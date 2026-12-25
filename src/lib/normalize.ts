import {
  AI_RANK,
  actionLabel,
  classifyCode,
  describeDigitalSourceType,
  explainValidationCode,
  isTamperCode,
  isUntrustedCode,
  relationshipLabel,
} from './explain';
import { shortUrl } from './format';
import type {
  AiEvidence,
  AiInvolvement,
  AiLevel,
  CautionReason,
  IngredientView,
  SignerInfo,
  TimelineEntry,
  ToolInfo,
  TrustStatus,
  ValidationItem,
  ValidationLevel,
  ViewModel,
} from './types';

/* Pure functions only: no c2pa-web imports here, so it's unit-testable with JSON fixtures. */

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown): string | undefined => (typeof v === 'string' && v.trim() ? v : undefined);
/** Read the first present key, so we accept both snake_case and camelCase JSON. */
function pick(o: Obj | undefined, ...keys: string[]): unknown {
  if (!o) return undefined;
  for (const k of keys) if (o[k] !== undefined && o[k] !== null) return o[k];
  return undefined;
}

export interface NormalizeOptions {
  /** Whether a trust list was successfully loaded into the engine. */
  trustListLoaded: boolean;
}

export function emptyViewModel(opts: NormalizeOptions): ViewModel {
  return {
    verdict: { state: 'none', reasons: [] },
    hasManifest: false,
    signer: null,
    tool: null,
    ai: { level: 'unspecified', evidence: [] },
    timeline: [],
    ingredients: [],
    validation: [],
    raw: null,
    meta: { manifestCount: 0, trustListLoaded: opts.trustListLoaded },
    objectUrls: [],
  };
}

export function normalizeManifestStore(store: unknown, opts: NormalizeOptions): ViewModel {
  if (!isObj(store)) return emptyViewModel(opts);

  const manifestsRaw = pick(store, 'manifests');
  const manifests: Obj = isObj(manifestsRaw) ? manifestsRaw : {};
  const activeLabel = str(pick(store, 'active_manifest', 'activeManifest'));
  let active: Obj | undefined =
    activeLabel && isObj(manifests[activeLabel]) ? (manifests[activeLabel] as Obj) : undefined;
  if (!active) active = Object.values(manifests).find(isObj);
  if (!active) return emptyViewModel(opts);

  const validationState = str(pick(store, 'validation_state', 'validationState'));
  const validation = collectValidation(store);
  const verdict = computeVerdict(validation, validationState, opts);
  const trust: TrustStatus = verdict.trusted ? 'trusted' : verdict.untrusted ? 'untrusted' : 'unknown';

  const { actions, templates } = collectActions(active);

  return {
    verdict: { state: verdict.reasons.length ? 'caution' : 'verified', reasons: verdict.reasons },
    hasManifest: true,
    signer: buildSigner(active, trust),
    tool: buildTool(active, actions),
    ai: buildAi(active, manifests, actions, templates),
    timeline: buildTimeline(actions, templates),
    ingredients: buildIngredients(active),
    validation,
    raw: store,
    meta: {
      activeManifestLabel: activeLabel,
      manifestCount: Object.keys(manifests).length,
      trustListLoaded: opts.trustListLoaded,
      validationState,
    },
    objectUrls: [],
  };
}

/* ---------------------------------------------------------------- validation + verdict */

function toItem(raw: unknown, forced?: ValidationLevel): ValidationItem | null {
  if (!isObj(raw)) return null;
  const code = str(raw.code);
  if (!code) return null;
  const rawExplanation = str(raw.explanation);
  const e = explainValidationCode(code, rawExplanation);
  return {
    code,
    level: forced ?? classifyCode(code),
    title: e.title,
    explanation: e.plain,
    where: shortUrl(str(raw.url)),
    rawExplanation,
  };
}

function collectValidation(store: Obj): ValidationItem[] {
  const items: ValidationItem[] = [];
  const results = pick(store, 'validation_results', 'validationResults');
  if (isObj(results)) {
    const am = pick(results, 'activeManifest', 'active_manifest');
    if (isObj(am)) {
      const lists: [string, ValidationLevel][] = [
        ['success', 'success'],
        ['informational', 'info'],
        ['failure', 'failure'],
      ];
      for (const [key, level] of lists) {
        for (const r of arr(am[key])) {
          const item = toItem(r, level);
          if (item) items.push(item);
        }
      }
    }
  }
  if (items.length === 0) {
    for (const r of arr(pick(store, 'validation_status', 'validationStatus'))) {
      const item = toItem(r);
      if (item) items.push(item);
    }
  }
  // de-duplicate on code + location
  const seen = new Set<string>();
  return items.filter((i) => {
    const k = `${i.code}|${i.where ?? ''}|${i.level}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

function computeVerdict(items: ValidationItem[], validationState: string | undefined, opts: NormalizeOptions) {
  const failures = items.filter((i) => i.level === 'failure');
  const tamper = failures.filter((i) => isTamperCode(i.code));
  const untrustedItems = failures.filter((i) => isUntrustedCode(i.code));
  const other = failures.filter((i) => !isTamperCode(i.code) && !isUntrustedCode(i.code));
  const trusted =
    items.some((i) => i.code === 'signingCredential.trusted' && i.level === 'success') ||
    validationState === 'Trusted';
  const untrusted = untrustedItems.length > 0;

  const reasons: CautionReason[] = [];
  if (tamper.length) reasons.push('modified');
  if (other.length || (validationState === 'Invalid' && !tamper.length && !untrusted)) reasons.push('invalid');
  if (untrusted) reasons.push(opts.trustListLoaded ? 'untrusted' : 'trust-unchecked');
  else if (!trusted && reasons.length === 0) reasons.push('trust-unchecked');

  return { reasons, trusted, untrusted };
}

/* ---------------------------------------------------------------- assertions */

interface Assertion {
  label: string;
  data: unknown;
}

function getAssertions(manifest: Obj): Assertion[] {
  const raw = pick(manifest, 'assertions');
  if (Array.isArray(raw)) {
    return raw
      .filter(isObj)
      .map((a) => ({ label: str(a.label) ?? '', data: a.data }))
      .filter((a) => a.label);
  }
  if (isObj(raw)) return Object.entries(raw).map(([label, data]) => ({ label, data }));
  return [];
}

const baseLabel = (l: string) => l.replace(/__\d+$/, '');

function collectActions(manifest: Obj): { actions: Obj[]; templates: Obj[] } {
  const actions: Obj[] = [];
  const templates: Obj[] = [];
  for (const a of getAssertions(manifest)) {
    const l = baseLabel(a.label);
    if ((l === 'c2pa.actions' || l === 'c2pa.actions.v2') && isObj(a.data)) {
      actions.push(...arr(a.data.actions).filter(isObj));
      templates.push(...arr(a.data.templates).filter(isObj));
    }
  }
  return { actions, templates };
}

function sourceTypeFor(action: Obj, templates: Obj[]): string | undefined {
  const own = str(pick(action, 'digitalSourceType', 'digital_source_type'));
  if (own) return own;
  const name = str(action.action);
  const t = templates.find((t) => {
    const ta = str(t.action);
    return ta && (ta === name || ta === '*');
  });
  return t ? str(pick(t, 'digitalSourceType', 'digital_source_type')) : undefined;
}

function agentName(v: unknown): string | undefined {
  if (typeof v === 'string') return str(v);
  if (isObj(v)) {
    const n = str(v.name);
    const ver = str(v.version);
    return n ? (ver ? `${n} ${ver}` : n) : undefined;
  }
  return undefined;
}

/* ---------------------------------------------------------------- signer / tool */

function buildSigner(manifest: Obj, trust: TrustStatus): SignerInfo | null {
  const sig = pick(manifest, 'signature_info', 'signatureInfo');
  if (!isObj(sig)) return null;
  const issuer = str(sig.issuer);
  const commonName = str(pick(sig, 'common_name', 'commonName'));
  return {
    name: issuer ?? commonName ?? 'Unknown signer',
    commonName: issuer && commonName && commonName !== issuer ? commonName : undefined,
    algorithm: str(pick(sig, 'alg', 'algorithm')),
    serial: str(pick(sig, 'cert_serial_number', 'certSerialNumber')),
    signedAt: str(sig.time),
    trust,
  };
}

function findExifDevice(manifest: Obj): string | undefined {
  for (const a of getAssertions(manifest)) {
    if (!/^(stds|c2pa)\.exif/.test(a.label) || !isObj(a.data)) continue;
    let make: string | undefined;
    let model: string | undefined;
    for (const [k, v] of Object.entries(a.data)) {
      if (/(^|:)Make$/i.test(k)) make = str(v);
      if (/(^|:)Model$/i.test(k)) model = str(v);
    }
    const joined = [make, model && make && model.startsWith(make) ? model.slice(make.length).trim() : model]
      .filter(Boolean)
      .join(' ');
    if (joined) return joined;
  }
  return undefined;
}

function buildTool(manifest: Obj, actions: Obj[]): ToolInfo | null {
  const infos = arr(pick(manifest, 'claim_generator_info', 'claimGeneratorInfo')).filter(isObj);
  const first = infos[0];
  const raw = str(pick(manifest, 'claim_generator', 'claimGenerator'));
  let name = first ? str(first.name) : undefined;
  let version = first ? str(first.version) : undefined;
  if (!name && raw) {
    const token = raw.split(/\s+/)[0];
    const [n, v] = token.split('/');
    name = n.replace(/_/g, ' ');
    version = version ?? v;
  }
  if (!name) {
    const created = actions.find((a) => a.action === 'c2pa.created') ?? actions[0];
    const agent = created ? agentName(created.softwareAgent) : undefined;
    if (agent) name = agent;
  }
  const device = findExifDevice(manifest);
  const title = str(manifest.title);
  const format = str(manifest.format);
  if (!name && !device && !title && !raw) return null;
  return { name, version, raw, device, title, format };
}

/* ---------------------------------------------------------------- AI involvement */

function evidenceFromActions(
  actions: Obj[],
  templates: Obj[],
  origin: AiEvidence['origin'],
  where?: string,
): AiEvidence[] {
  const out: AiEvidence[] = [];
  const seen = new Set<string>();
  for (const a of actions) {
    const st = sourceTypeFor(a, templates);
    if (!st) continue;
    const d = describeDigitalSourceType(st);
    if (origin === 'earlier-version' && (d.level === 'not-ai' || d.level === 'unspecified')) continue;
    const k = `${d.key}|${origin}|${where ?? ''}`;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push({ sourceType: d.key, label: d.label, level: d.level, origin, where });
  }
  return out;
}

function buildAi(active: Obj, manifests: Obj, actions: Obj[], templates: Obj[]): AiInvolvement {
  const evidence = evidenceFromActions(actions, templates, 'this-file');

  const visited = new Set<Obj>([active]);
  const walk = (m: Obj, depth: number) => {
    if (depth > 6) return;
    for (const ing of arr(m.ingredients).filter(isObj)) {
      const label = str(pick(ing, 'active_manifest', 'activeManifest'));
      const child = label && isObj(manifests[label]) ? (manifests[label] as Obj) : undefined;
      if (!child || visited.has(child)) continue;
      visited.add(child);
      const { actions: ca, templates: ct } = collectActions(child);
      evidence.push(...evidenceFromActions(ca, ct, 'earlier-version', str(ing.title)));
      walk(child, depth + 1);
    }
  };
  walk(active, 0);

  let level: AiLevel = 'unspecified';
  for (const e of evidence) if (AI_RANK[e.level] > AI_RANK[level]) level = e.level;
  return { level, evidence };
}

/* ---------------------------------------------------------------- timeline / ingredients */

function buildTimeline(actions: Obj[], templates: Obj[]): TimelineEntry[] {
  return actions.map((a, i) => {
    const action = str(a.action) ?? 'c2pa.unknown';
    const params = isObj(a.parameters) ? a.parameters : {};
    const st = sourceTypeFor(a, templates);
    const d = st ? describeDigitalSourceType(st) : undefined;
    return {
      id: `${i}-${action}`,
      action,
      label: actionLabel(action),
      description: str(a.description) ?? str(params.description),
      when: str(a.when),
      software: agentName(a.softwareAgent),
      aiLevel: d && (d.level === 'generated' || d.level === 'composite' || d.level === 'algorithmic') ? d.level : undefined,
      sourceTypeLabel: d?.label,
    };
  });
}

function ingredientProblems(ing: Obj): string[] {
  const problems: string[] = [];
  const results = pick(ing, 'validation_results', 'validationResults');
  const lists: unknown[] = [];
  if (isObj(results)) {
    const am = pick(results, 'activeManifest', 'active_manifest');
    if (isObj(am)) lists.push(...arr(am.failure));
  }
  if (lists.length === 0) {
    lists.push(...arr(pick(ing, 'validation_status', 'validationStatus')).filter((s) => isObj(s) && classifyCode(str(s.code) ?? '') === 'failure'));
  }
  for (const r of lists) {
    if (isObj(r) && str(r.code)) problems.push(explainValidationCode(str(r.code)!, str(r.explanation)).title);
  }
  return [...new Set(problems)];
}

function buildIngredients(active: Obj): IngredientView[] {
  return arr(active.ingredients)
    .filter(isObj)
    .map((ing, i) => {
      const thumb = isObj(ing.thumbnail) ? ing.thumbnail : undefined;
      const relationship = str(ing.relationship) ?? 'componentOf';
      return {
        id: `${i}-${str(pick(ing, 'instance_id', 'instanceId')) ?? i}`,
        title: str(ing.title) ?? `Source ${i + 1}`,
        format: str(ing.format),
        relationship,
        relationshipLabel: relationshipLabel(relationship),
        thumbnailUri: thumb ? str(thumb.identifier) ?? str(thumb.uri) : undefined,
        thumbnailFormat: thumb ? str(thumb.format) : undefined,
        hasProvenance: !!str(pick(ing, 'active_manifest', 'activeManifest')),
        problems: ingredientProblems(ing),
      };
    });
}
