export type VerdictState = 'verified' | 'caution' | 'none';

/** Why a file got "caution". More than one can apply. */
export type CautionReason = 'modified' | 'invalid' | 'untrusted' | 'trust-unchecked';

export type AiLevel = 'generated' | 'composite' | 'algorithmic' | 'not-ai' | 'unspecified';
export type TrustStatus = 'trusted' | 'untrusted' | 'unknown';
export type ValidationLevel = 'success' | 'info' | 'failure';

export interface ValidationItem {
  code: string;
  level: ValidationLevel;
  title: string;
  explanation: string;
  /** Where in the manifest the check applied (shortened JUMBF URL). */
  where?: string;
  /** The library's own explanation string, if any. */
  rawExplanation?: string;
}

export interface SignerInfo {
  /** Best display name (issuer organisation, else certificate common name). */
  name: string;
  commonName?: string;
  algorithm?: string;
  serial?: string;
  signedAt?: string;
  trust: TrustStatus;
}

export interface ToolInfo {
  name?: string;
  version?: string;
  /** The raw claim_generator string. */
  raw?: string;
  /** Camera/device from EXIF assertion, if present. */
  device?: string;
  title?: string;
  format?: string;
}

export interface AiEvidence {
  sourceType: string;
  label: string;
  level: AiLevel;
  origin: 'this-file' | 'earlier-version';
  where?: string;
}

export interface AiInvolvement {
  level: AiLevel;
  evidence: AiEvidence[];
}

export interface TimelineEntry {
  id: string;
  action: string;
  label: string;
  description?: string;
  when?: string;
  software?: string;
  aiLevel?: AiLevel;
  sourceTypeLabel?: string;
}

export interface IngredientView {
  id: string;
  title: string;
  format?: string;
  relationship: string;
  relationshipLabel: string;
  thumbnailUri?: string;
  thumbnailFormat?: string;
  thumbnailUrl?: string;
  hasProvenance: boolean;
  problems: string[];
}

export interface ViewModel {
  verdict: { state: VerdictState; reasons: CautionReason[] };
  hasManifest: boolean;
  signer: SignerInfo | null;
  tool: ToolInfo | null;
  ai: AiInvolvement;
  timeline: TimelineEntry[];
  ingredients: IngredientView[];
  validation: ValidationItem[];
  /** Raw manifest store JSON exactly as returned by the library (null when none). */
  raw: unknown;
  meta: {
    activeManifestLabel?: string;
    manifestCount: number;
    trustListLoaded: boolean;
    validationState?: string;
  };
  /** Blob URLs created for thumbnails; release with releaseViewModel(). */
  objectUrls: string[];
}
