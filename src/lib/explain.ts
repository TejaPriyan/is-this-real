import type { AiLevel, CautionReason, ValidationLevel, VerdictState } from './types';

/* ---------------------------------------------------------------- validation codes */

export interface CodeExplanation {
  title: string;
  plain: string;
}

const CODES: Record<string, CodeExplanation> = {
  'claimSignature.validated': {
    title: 'Signature is valid',
    plain:
      "The digital signature on the credentials checks out, so the credentials haven't been altered since they were signed.",
  },
  'claimSignature.insideValidity': {
    title: 'Signed while the certificate was valid',
    plain: "The signature was made while the signer's certificate was within its valid dates.",
  },
  'claimSignature.mismatch': {
    title: "Signature doesn't match",
    plain:
      "The digital signature doesn't match the credentials' contents. The credentials themselves may have been edited or damaged.",
  },
  'signingCredential.trusted': {
    title: 'Signer is on the trust list',
    plain: "The certificate used to sign this file chains to an organization on the trust list this app uses.",
  },
  'signingCredential.untrusted': {
    title: "Signer isn't on the trust list",
    plain:
      "The signature may be mathematically fine, but the signer's certificate isn't on the trust list this app uses, so we can't confirm who the signer really is. This is common with test certificates and newer or smaller signers.",
  },
  'signingCredential.expired': {
    title: "Signer's certificate had expired",
    plain: "The signer's certificate was outside its valid dates when the file was signed.",
  },
  'signingCredential.invalid': {
    title: "Signer's certificate is invalid",
    plain: "The certificate used to sign this file doesn't meet the requirements for Content Credentials signing.",
  },
  'signingCredential.revoked': {
    title: "Signer's certificate was revoked",
    plain: 'The issuer withdrew the signer\'s certificate, so signatures made with it should not be relied on.',
  },
  'signingCredential.ocsp.notRevoked': {
    title: 'Certificate not revoked',
    plain: 'An online status check says the signer\'s certificate had not been revoked.',
  },
  'signingCredential.ocsp.skipped': {
    title: 'Revocation check skipped',
    plain: "To protect your privacy this app doesn't contact certificate servers, so revocation wasn't checked.",
  },
  'signingCredential.ocsp.inaccessible': {
    title: 'Revocation check unavailable',
    plain: "The certificate status server couldn't be reached, so revocation wasn't checked.",
  },
  'signingCredential.ocsp.revoked': {
    title: "Signer's certificate was revoked",
    plain: 'An online status check reports that the signer\'s certificate has been revoked.',
  },
  'timeStamp.validated': {
    title: 'Trusted timestamp is valid',
    plain: 'A third-party timestamp confirms when the file was signed.',
  },
  'timeStamp.trusted': {
    title: 'Timestamp authority is trusted',
    plain: 'The service that timestamped this file is on the trust list.',
  },
  'timeStamp.mismatch': {
    title: "Timestamp doesn't match",
    plain: "The third-party timestamp doesn't match the signature, so the signing time can't be relied on.",
  },
  'timeStamp.untrusted': {
    title: "Timestamp authority isn't trusted",
    plain: "The service that timestamped this file isn't on the trust list, so the signing time is unconfirmed.",
  },
  'timeStamp.outsideValidity': {
    title: 'Timestamp outside certificate validity',
    plain: "The timestamp falls outside the dates the signer's certificate was valid.",
  },
  'assertion.dataHash.match': {
    title: 'Image data matches what was signed',
    plain: "The file's image data is identical to what the signer fingerprinted, with no changes since signing.",
  },
  'assertion.dataHash.mismatch': {
    title: 'Image data was changed after signing',
    plain:
      'The fingerprint (hash) of the image no longer matches the one recorded when it was signed. Pixels or file contents were changed after the credentials were attached, by an edit, a re-save, or deliberate tampering.',
  },
  'assertion.bmffHash.match': {
    title: 'File contents match what was signed',
    plain: 'The media boxes in this file are identical to what the signer fingerprinted.',
  },
  'assertion.bmffHash.mismatch': {
    title: 'File contents were changed after signing',
    plain: 'The fingerprint of the media boxes no longer matches the one recorded at signing time.',
  },
  'assertion.boxesHash.match': {
    title: 'File contents match what was signed',
    plain: 'The file structure is identical to what the signer fingerprinted.',
  },
  'assertion.boxesHash.mismatch': {
    title: 'File contents were changed after signing',
    plain: 'The fingerprint of the file structure no longer matches the one recorded at signing time.',
  },
  'assertion.collectionHash.mismatch': {
    title: 'Files in the collection were changed',
    plain: 'At least one file covered by the signature no longer matches its recorded fingerprint.',
  },
  'assertion.hashedURI.match': {
    title: 'Credential details are intact',
    plain: 'Every item inside the credentials matches its recorded fingerprint.',
  },
  'assertion.hashedURI.mismatch': {
    title: 'Credential details were altered',
    plain:
      "An item inside the credentials (such as the edit history) doesn't match its recorded fingerprint, so the credentials may have been tampered with.",
  },
  'assertion.missing': {
    title: 'A signed item is missing',
    plain: 'The credentials refer to an item that is not present in the file.',
  },
  'assertion.undeclared': {
    title: 'Unexpected extra item',
    plain: "The file contains an item that the signature doesn't account for.",
  },
  'claim.missing': {
    title: 'Claim is missing',
    plain: 'The credentials are incomplete: the main claim could not be found.',
  },
  'claim.multiple': {
    title: 'Multiple claims found',
    plain: 'The credentials contain more than one claim where only one is allowed.',
  },
  'claim.hardBindings.missing': {
    title: "Credentials aren't tied to the image",
    plain: "The credentials don't include a fingerprint of the image, so they can't prove they belong to this file.",
  },
  'claim.cbor.invalid': {
    title: 'Credentials are malformed',
    plain: "The credentials' data structure is damaged or invalid.",
  },
  'manifest.inaccessible': {
    title: 'Part of the history is unavailable',
    plain: "An earlier set of credentials referenced by this file couldn't be read.",
  },
  'manifest.multipleParents': {
    title: 'Multiple parent files',
    plain: 'The credentials list more than one parent file, which is not allowed.',
  },
  'manifest.update.invalid': {
    title: 'Invalid metadata-only update',
    plain: 'An update that should only change metadata changed more than that.',
  },
  'manifest.update.wrongParents': {
    title: 'Invalid update parentage',
    plain: "A metadata-only update doesn't have exactly one parent, as required.",
  },
  'ingredient.manifest.validated': {
    title: 'Source image credentials are valid',
    plain: 'The credentials on a source image used to make this file validate correctly.',
  },
  'ingredient.claimSignature.validated': {
    title: "Source image's signature is valid",
    plain: 'The signature on a source image used to make this file checks out.',
  },
  'ingredient.manifest.mismatch': {
    title: "Source image credentials don't match",
    plain: "The credentials attached to a source image don't match what this file recorded about it.",
  },
  'ingredient.hashedURI.mismatch': {
    title: "Source image details don't match",
    plain: "A source image's recorded details don't match their fingerprint.",
  },
  'algorithm.deprecated': {
    title: 'Older cryptographic algorithm',
    plain: 'The file uses an algorithm that is being phased out. It still works but is no longer recommended.',
  },
  'general.error': {
    title: 'Unexpected problem while checking',
    plain: 'The verifier hit an unexpected problem while checking part of this file.',
  },
};

const INFO_CODES = new Set([
  'signingCredential.ocsp.skipped',
  'signingCredential.ocsp.inaccessible',
  'algorithm.deprecated',
]);

export function classifyCode(code: string): ValidationLevel {
  if (INFO_CODES.has(code)) return 'info';
  if (/\.(match|validated|trusted|insideValidity|notRevoked)$/.test(code)) return 'success';
  return 'failure';
}

/** Failures that mean "bytes or credential contents changed after signing". */
export function isTamperCode(code: string): boolean {
  return /\.(dataHash|bmffHash|boxesHash|collectionHash|multiAssertionHash)\.mismatch$/.test(code) ||
    code === 'assertion.hashedURI.mismatch';
}

/** Failures that mean "signer (or timestamp authority) not on the trust list". */
export function isUntrustedCode(code: string): boolean {
  return code === 'signingCredential.untrusted' || code === 'timeStamp.untrusted';
}

export function explainValidationCode(code: string, rawExplanation?: string): CodeExplanation {
  const known = CODES[code];
  if (known) return known;
  const level = classifyCode(code);
  if (code.endsWith('.mismatch')) {
    return {
      title: 'A fingerprint check failed',
      plain: `Something recorded in the credentials no longer matches the file (${code}). This usually means the file or its credentials were changed after signing.`,
    };
  }
  if (code.endsWith('.missing')) {
    return {
      title: 'Something expected is missing',
      plain: `The credentials are missing an expected part (${code}).`,
    };
  }
  if (level === 'success') {
    return { title: 'Check passed', plain: `This check passed (${code}).` };
  }
  return {
    title: level === 'info' ? 'Note from the verifier' : 'A check did not pass',
    plain: rawExplanation
      ? `The verifier reported: “${rawExplanation}”`
      : `The verifier reported ${code}, which this app doesn't have a plain-English description for yet.`,
  };
}

/* ---------------------------------------------------------------- action labels */

const ACTIONS: Record<string, string> = {
  'c2pa.created': 'Created',
  'c2pa.opened': 'Opened existing file',
  'c2pa.edited': 'Edited',
  'c2pa.filtered': 'Filter applied',
  'c2pa.cropped': 'Cropped',
  'c2pa.resized': 'Resized',
  'c2pa.color_adjustments': 'Color adjustments',
  'c2pa.converted': 'Converted to another format',
  'c2pa.drawing': 'Drawing added',
  'c2pa.placed': 'Another image placed in',
  'c2pa.removed': 'Content removed',
  'c2pa.orientation': 'Rotated or flipped',
  'c2pa.repackaged': 'Repackaged (content unchanged)',
  'c2pa.transcoded': 'Re-encoded',
  'c2pa.published': 'Published',
  'c2pa.redacted': 'Information redacted',
  'c2pa.produced': 'Produced',
  'c2pa.watermarked': 'Watermarked',
  'c2pa.copied': 'Copied',
  'c2pa.deleted': 'Deleted content',
  'c2pa.managed': 'Managed',
  'c2pa.dubbed': 'Audio dubbed',
  'c2pa.trimmed': 'Trimmed',
  'c2pa.unknown': 'Unspecified change',
  'c2pa.minorretouching': 'Minor retouching',
  'c2pa.metadata': 'Metadata changed',
};

export function humanize(s: string): string {
  const cleaned = s
    .replace(/^[a-z0-9]+\./i, '')
    .replace(/[_\-.]+/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .trim()
    .toLowerCase();
  return cleaned ? cleaned[0].toUpperCase() + cleaned.slice(1) : s;
}

export function actionLabel(action: string): string {
  return ACTIONS[action] ?? humanize(action);
}

export function relationshipLabel(rel: string): string {
  switch (rel) {
    case 'parentOf':
      return 'Original (parent)';
    case 'componentOf':
      return 'Component added';
    case 'inputTo':
      return 'Input';
    default:
      return humanize(rel);
  }
}

/* ---------------------------------------------------------------- digitalSourceType */

const SOURCE_TYPES: Record<string, { label: string; level: AiLevel }> = {
  trainedAlgorithmicMedia: { label: 'Generated by an AI model', level: 'generated' },
  trainedAlgorithmicData: { label: 'Data produced by an AI model', level: 'generated' },
  compositeWithTrainedAlgorithmicMedia: {
    label: 'Composite that includes AI-generated elements',
    level: 'composite',
  },
  compositeSynthetic: { label: 'Composite of synthetic elements', level: 'composite' },
  algorithmicMedia: { label: 'Generated by an algorithm (not a trained AI model)', level: 'algorithmic' },
  digitalCapture: { label: 'Captured by a camera or device', level: 'not-ai' },
  computationalCapture: { label: 'Captured with computational processing', level: 'not-ai' },
  compositeCapture: { label: 'Composite of captured media', level: 'not-ai' },
  composite: { label: 'Composite of media', level: 'not-ai' },
  negativeFilm: { label: 'Scan of a film negative', level: 'not-ai' },
  positiveFilm: { label: 'Scan of a film positive', level: 'not-ai' },
  print: { label: 'Scan of a print', level: 'not-ai' },
  digitalCreation: { label: 'Created digitally by a person', level: 'not-ai' },
  dataDrivenMedia: { label: 'Created from data', level: 'not-ai' },
  virtualRecording: { label: 'Virtual recording', level: 'not-ai' },
  screenCapture: { label: 'Screen capture', level: 'not-ai' },
  minorHumanEdits: { label: 'Minor human edits', level: 'not-ai' },
  humanEdits: { label: 'Human edits', level: 'not-ai' },
  softwareImage: { label: 'Made by software', level: 'not-ai' },
};

export function describeDigitalSourceType(value: string): { key: string; label: string; level: AiLevel } {
  const key = value.split(/[/#]/).filter(Boolean).pop() ?? value;
  const known = SOURCE_TYPES[key];
  if (known) return { key, ...known };
  return { key, label: humanize(key), level: 'unspecified' };
}

export const AI_RANK: Record<AiLevel, number> = {
  unspecified: 0,
  'not-ai': 1,
  algorithmic: 2,
  composite: 3,
  generated: 4,
};

export function aiBadgeCopy(level: AiLevel): { label: string; detail: string } {
  switch (level) {
    case 'generated':
      return {
        label: 'AI-generated',
        detail: 'The signer declared this image was made with a generative AI model.',
      };
    case 'composite':
      return {
        label: 'Includes AI-generated elements',
        detail: 'The signer declared that parts of this image were produced by a generative AI model.',
      };
    case 'algorithmic':
      return {
        label: 'Algorithmically generated',
        detail: 'The signer declared this image was produced by software or an algorithm rather than captured.',
      };
    case 'not-ai':
      return {
        label: 'No AI declared',
        detail:
          'The credentials describe a non-AI origin (for example a camera capture). That is what the signer declared; it is not independent proof.',
      };
    default:
      return {
        label: 'AI use not stated',
        detail: "The credentials don't say whether AI was involved. That is not the same as saying it wasn't.",
      };
  }
}

/* ---------------------------------------------------------------- verdict copy */

export interface VerdictCopy {
  title: string;
  body: string;
  points: { reason: CautionReason; text: string }[];
}

export const VERDICT_NOTE =
  'Content Credentials show who signed a file and what changed, not whether the scene itself is true.';

const REASON_TEXT: Record<CautionReason, string> = {
  modified:
    'The file was changed after it was signed. The fingerprint stored in the credentials no longer matches the image data. It may have been edited by a tool that doesn\'t update credentials, re-saved, or deliberately altered.',
  invalid:
    'Some validation checks failed. The credentials may be damaged or incorrectly built. See the results list for details.',
  untrusted:
    "The signer isn't on the trust list this app uses. The signature may be valid, but we can't confirm who the signer really is. Test certificates and new or small signers look like this.",
  'trust-unchecked':
    "We couldn't check the signer against a trust list (it failed to load, is disabled, or the file carries no signer details), so the signer's identity is unconfirmed.",
};

export function describeVerdict(state: VerdictState, reasons: CautionReason[]): VerdictCopy {
  switch (state) {
    case 'verified':
      return {
        title: 'Verified: credentials are intact',
        body: 'This file carries Content Credentials. The digital signature is valid, the file matches what was signed, and the signer is on the trust list.',
        points: [],
      };
    case 'caution':
      return {
        title: 'Caution: look closer before relying on this',
        body: 'This file carries Content Credentials, but something about them needs your attention:',
        points: reasons.map((reason) => ({ reason, text: REASON_TEXT[reason] })),
      };
    default:
      return {
        title: 'No Content Credentials found',
        body: 'This does NOT mean the image is fake. Many apps and platforms strip this metadata when images are uploaded, screenshotted, or re-saved, and most images never had it in the first place.',
        points: [],
      };
  }
}
