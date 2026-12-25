export const MAX_FILE_BYTES = 100 * 1024 * 1024; // hard limit: the whole file is read into memory
export const LARGE_FILE_WARN_BYTES = 25 * 1024 * 1024;

// Public C2PA trust list (PEM bundle of trust anchors). Only this public file is downloaded;
// no image data is ever sent anywhere.
// TODO(verify): confirm this URL still serves the current list.
const DEFAULT_ANCHORS =
  'https://raw.githubusercontent.com/c2pa-org/conformance-public/main/trust-list/C2PA-TRUST-LIST.pem';

const env = import.meta.env;

export const TRUST = {
  /** Empty string disables trust checking. */
  anchorsUrl: (env.VITE_TRUST_ANCHORS_URL ?? DEFAULT_ANCHORS) as string,
  allowedListUrl: (env.VITE_TRUST_ALLOWED_LIST_URL || undefined) as string | undefined,
  configUrl: (env.VITE_TRUST_CONFIG_URL || undefined) as string | undefined,
};
