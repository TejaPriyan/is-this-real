# Is This Real? · Client-Side C2PA Content Credentials Checker

> Drag in an image and inspect its Content Credentials (C2PA) right in your browser: who signed it, which camera or tool created it, what edits were recorded, and whether generative AI was involved. Everything runs 100% client-side via WebAssembly — nothing is uploaded.

**Live App:** [is-this-real-c2pa.vercel.app](https://is-this-real-c2pa.vercel.app/)

[![CI](https://github.com/TejaPriyan/is-this-real/actions/workflows/ci.yml/badge.svg)](https://github.com/TejaPriyan/is-this-real/actions/workflows/ci.yml)
[![C2PA](https://img.shields.io/badge/standard-C2PA-blue.svg)](https://c2pa.org)
[![Privacy](https://img.shields.io/badge/privacy-100%25%20local-success.svg)]()

---

## Features

- **100% Local & Privacy-Hardened**: Verification executes entirely in your browser via `@contentauth/c2pa-web` (WebAssembly + Web Workers) with `remoteManifestFetch: false` and `ocspFetch: false` enforced across every initialization fallback.
- **Magic-Byte Format Sniffing**: Validates real file headers for JPEG, PNG, WebP, AVIF, HEIC, HEIF, TIFF, DNG, GIF, and SVG without trusting file extensions.
- **Cryptographic Trust Verification**: Checks X.509 signing chains against the public C2PA Trust List.
- **Generative AI Detection**: Surfaces IPTC/C2PA digital source declarations from tools such as Adobe Firefly, DALL-E, and Midjourney.
- **Edit & Activity Timeline**: Step-by-step provenance history of crops, adjustments, retouching, and parent ingredients.
- **Interactive 1-Byte Tamper Simulator**: Flips a single byte inside a signed JPEG, PNG, or WebP bitstream while leaving the manifest container untouched to demonstrate cryptographic hash tamper detection live.
- **Reproducible JSON Provenance Reports**: Export full provenance reports including the file's SHA-256 digest and raw JUMBF manifest store.

## Getting Started

```bash
npm install
npm run dev
```

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Generate sample assets and start Vite dev server |
| `npm run typecheck` | Type-check with TypeScript (`tsc --noEmit`) |
| `npm test` | Run Vitest unit test suite |
| `npm run build` | Type-check and create production bundle in `dist/` |

## License

MIT © 2026 Teja Priyan
