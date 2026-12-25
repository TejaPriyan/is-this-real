import { useCallback, useEffect, useRef, useState } from 'react';
import { DropZone } from './components/DropZone';
import { FilePreview } from './components/FilePreview';
import { Icon } from './components/Icons';
import { PrivacyNote } from './components/PrivacyNote';
import { Results } from './components/Results';
import { ResultSkeleton } from './components/ResultSkeleton';
import { SampleRow } from './components/SampleRow';
import { ThemeToggle } from './components/ThemeToggle';
import { inspectBlob, InspectError, releaseViewModel } from './lib/c2pa';
import { detectMime } from './lib/files';
import type { TamperInfo } from './lib/tamper';
import type { ViewModel } from './lib/types';

const FAQ_ITEMS = [
  {
    q: 'Are my photos uploaded to any server?',
    a: 'No. Every byte is verified locally inside your browser using WebAssembly (@contentauth/c2pa-web). Remote manifest fetching and OCSP calls are explicitly disabled.',
  },
  {
    q: 'What are Content Credentials (C2PA)?',
    a: 'Content Credentials are cryptographically signed JUMBF metadata manifests defined by the Coalition for Content Provenance and Authenticity (C2PA) that record camera origin, edits, and generative AI involvement.',
  },
  {
    q: 'Can this tool detect AI-generated images without C2PA metadata?',
    a: 'No. It verifies cryptographic C2PA provenance rather than guessing with statistical AI detectors. If an image lacks Content Credentials, it reports that no provenance data was found.',
  },
  {
    q: 'What does the Tamper Detection Simulator do?',
    a: 'It flips a single byte inside the image bitstream of a signed JPEG, PNG, or WebP while leaving the manifest untouched, letting you watch C2PA cryptographic hash validation catch the modification.',
  },
];

export default function App() {
  const [file, setFile] = useState<File | null>(null);
  const [detectedMime, setDetectedMime] = useState<string>('');
  const [fileWarning, setFileWarning] = useState<string | null>(null);
  const [originalFile, setOriginalFile] = useState<File | null>(null);
  const [originalMime, setOriginalMime] = useState<string>('');
  const [isTampered, setIsTampered] = useState(false);
  const [tamperInfo, setTamperInfo] = useState<TamperInfo | null>(null);
  const [vm, setVm] = useState<ViewModel | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{ title: string; message: string; detail?: string } | null>(null);
  const inspectSeqRef = useRef(0);

  const handleInspect = useCallback(async (targetFile: File, mimeHint?: string) => {
    const seq = ++inspectSeqRef.current;
    setLoading(true);
    setError(null);
    try {
      const mime = mimeHint || (await detectMime(targetFile, targetFile.name)) || targetFile.type || 'image/jpeg';
      if (seq !== inspectSeqRef.current) return;
      setDetectedMime(mime);
      const result = await inspectBlob(targetFile, mime);
      if (seq !== inspectSeqRef.current) {
        releaseViewModel(result);
        return;
      }
      setVm(result);
    } catch (err) {
      if (seq !== inspectSeqRef.current) return;
      console.error('Inspection error:', err);
      if (err instanceof InspectError) {
        setError({
          title: err.message,
          message: 'An error occurred during credential verification.',
          detail: err.detail,
        });
      } else {
        setError({
          title: 'Verification failed',
          message: err instanceof Error ? err.message : 'An unexpected error occurred.',
        });
      }
      setVm(null);
    } finally {
      if (seq === inspectSeqRef.current) {
        setLoading(false);
      }
    }
  }, []);

  const handleFileSelected = useCallback(
    (newFile: File, mime?: string, warning?: string) => {
      setFile(newFile);
      setDetectedMime(mime || newFile.type || '');
      setFileWarning(warning ?? null);
      setOriginalFile(null);
      setOriginalMime('');
      setIsTampered(false);
      setTamperInfo(null);
      handleInspect(newFile, mime);
    },
    [handleInspect],
  );

  const handleTampered = useCallback(
    (tamperedFile: File, info: TamperInfo) => {
      if (!originalFile && file) {
        setOriginalFile(file);
        setOriginalMime(detectedMime || file.type || '');
      }
      const nextMime = detectedMime || tamperedFile.type || '';
      setFile(tamperedFile);
      setIsTampered(true);
      setTamperInfo(info);
      handleInspect(tamperedFile, nextMime);
    },
    [file, originalFile, detectedMime, handleInspect],
  );

  const handleRevert = useCallback(() => {
    if (originalFile) {
      const mime = originalMime || originalFile.type || '';
      setFile(originalFile);
      setDetectedMime(mime);
      setOriginalFile(null);
      setOriginalMime('');
      setIsTampered(false);
      setTamperInfo(null);
      handleInspect(originalFile, mime);
    }
  }, [originalFile, originalMime, handleInspect]);

  const handleReset = useCallback(() => {
    inspectSeqRef.current += 1;
    setVm(null);
    setFile(null);
    setDetectedMime('');
    setFileWarning(null);
    setOriginalFile(null);
    setOriginalMime('');
    setIsTampered(false);
    setTamperInfo(null);
    setLoading(false);
    setError(null);
  }, []);

  // Safely revoke previous ViewModel blob URLs on change or unmount (StrictMode-safe).
  useEffect(() => {
    return () => {
      releaseViewModel(vm);
    };
  }, [vm]);

  return (
    <div className="flex min-h-screen flex-col selection:bg-accent/20">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-line/70 bg-surface/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={handleReset}
            className="flex cursor-pointer items-center gap-3 text-left transition-opacity hover:opacity-90"
            aria-label="Is This Real? Return to upload screen"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-accent-fg shadow-sm">
              <Icon name="shieldCheck" size={22} />
            </div>
            <div>
              <span className="block font-display text-lg font-bold tracking-tight text-ink sm:text-xl">
                Is This Real?
              </span>
              <p className="text-[11px] font-medium text-muted">Content Credentials Provenance Checker</p>
            </div>
          </button>

          <div className="flex items-center gap-3">
            <div className="hidden sm:block">
              <PrivacyNote />
            </div>
            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 py-8 px-4 sm:px-6">
        <div className="mx-auto max-w-6xl space-y-8">
          {!file ? (
            /* Upload / Hero View */
            <div className="space-y-8 animate-reveal">
              <div className="mx-auto max-w-2xl text-center space-y-3">
                <span className="chip border-accent/30 bg-accent/10 text-accent text-xs">
                  C2PA Specification Standard
                </span>
                <h1 className="font-display text-3xl font-extrabold tracking-tight text-ink sm:text-5xl">
                  Is this image real? Check its provenance.
                </h1>
                <p className="text-sm sm:text-base leading-relaxed text-muted">
                  Inspect digital signatures, camera origin, AI involvement, and complete edit history
                  directly in your browser. Nothing is uploaded anywhere.
                </p>
              </div>

              <div className="mx-auto max-w-2xl space-y-4">
                {error && (
                  <div
                    role="alert"
                    className="card flex items-start justify-between gap-4 border-2 border-warn/40 bg-warn-soft/25 p-4 text-left"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 font-display text-sm font-bold text-warn">
                        <Icon name="alert" size={16} />
                        <span>{error.title}</span>
                      </div>
                      <p className="text-xs text-ink/90 leading-relaxed">{error.message}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setError(null)}
                      className="btn-ghost shrink-0 rounded-lg px-2.5 py-1 text-xs font-semibold"
                      aria-label="Dismiss error"
                    >
                      Dismiss
                    </button>
                  </div>
                )}

                <DropZone
                  onFileSelected={handleFileSelected}
                  onError={(title, message) => setError({ title, message })}
                />
                <SampleRow
                  onSelectSample={(sampleFile, mime) => handleFileSelected(sampleFile, mime)}
                  onError={(title, message) => setError({ title, message })}
                />
              </div>

              {/* Information Cards Grid */}
              <div className="grid grid-cols-1 gap-4 pt-6 sm:grid-cols-2 lg:grid-cols-4">
                <div className="card p-5 space-y-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sunken text-accent">
                    <Icon name="shieldCheck" size={18} />
                  </div>
                  <h2 className="font-display font-bold text-ink text-sm">Cryptographic Seals</h2>
                  <p className="text-xs text-muted leading-relaxed">
                    Verify JUMBF manifest signatures created by authentic cameras and creative suites.
                  </p>
                </div>

                <div className="card p-5 space-y-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sunken text-accent">
                    <Icon name="sparkle" size={18} />
                  </div>
                  <h2 className="font-display font-bold text-ink text-sm">Generative AI Flags</h2>
                  <p className="text-xs text-muted leading-relaxed">
                    Detect AI generation declarations from DALL-E, Midjourney, Adobe Firefly, and more.
                  </p>
                </div>

                <div className="card p-5 space-y-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sunken text-accent">
                    <Icon name="list" size={18} />
                  </div>
                  <h2 className="font-display font-bold text-ink text-sm">Edit History Audit</h2>
                  <p className="text-xs text-muted leading-relaxed">
                    Inspect timeline of crops, color adjustments, retouching tools, and ingredient layers.
                  </p>
                </div>

                <div className="card p-5 space-y-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sunken text-accent">
                    <Icon name="lock" size={18} />
                  </div>
                  <h2 className="font-display font-bold text-ink text-sm">Zero Server Uploads</h2>
                  <p className="text-xs text-muted leading-relaxed">
                    Processed 100% locally via WebAssembly. Your photos and metadata never touch a cloud.
                  </p>
                </div>
              </div>

              {/* Frequently Asked Questions */}
              <section aria-labelledby="faq-heading" className="pt-8">
                <div className="mx-auto max-w-4xl space-y-4">
                  <h2 id="faq-heading" className="font-display text-xl font-bold text-ink text-center">
                    Frequently Asked Questions
                  </h2>
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {FAQ_ITEMS.map((item) => (
                      <div key={item.q} className="card p-5 space-y-2">
                        <h3 className="font-display text-sm font-bold text-ink">{item.q}</h3>
                        <p className="text-xs leading-relaxed text-muted">{item.a}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            </div>
          ) : (
            /* Results View */
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Left Column: Preview */}
              <div className="lg:col-span-5 sticky lg:top-20 space-y-4">
                <FilePreview file={file} mime={detectedMime} onReset={handleReset} />
                {fileWarning && (
                  <div className="rounded-xl border border-warn/40 bg-warn-soft/25 p-3 text-xs text-ink/90">
                    {fileWarning}
                  </div>
                )}
                <div className="block sm:hidden">
                  <PrivacyNote />
                </div>
              </div>

              {/* Right Column: Analysis */}
              <div className="lg:col-span-7 space-y-6">
                {loading && <ResultSkeleton />}

                {error && (
                  <div className="card border-2 border-warn/40 bg-warn-soft/20 p-6 space-y-3">
                    <div className="flex items-center gap-2.5 text-warn font-display font-bold">
                      <Icon name="alert" size={20} />
                      <h2>{error.title}</h2>
                    </div>
                    <p className="text-sm text-ink/90 leading-relaxed">{error.message}</p>
                    {error.detail && (
                      <p className="font-mono text-xs text-muted bg-surface/70 p-2.5 rounded-lg border border-line">
                        {error.detail}
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={handleReset}
                      className="btn btn-ghost text-xs font-semibold mt-2"
                    >
                      <Icon name="undo" size={14} />
                      <span>Try another file</span>
                    </button>
                  </div>
                )}

                {!loading && !error && vm && (
                  <Results
                    vm={vm}
                    file={file}
                    mime={detectedMime}
                    onFileTampered={handleTampered}
                    onRevertOriginal={handleRevert}
                    isTampered={isTampered}
                    tamperInfo={tamperInfo}
                  />
                )}
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="mt-16 border-t border-line/70 bg-surface/40 py-8 text-xs text-muted">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-6">
          <p>© {new Date().getFullYear()} Is This Real? · Powered by C2PA &amp; Content Authenticity Initiative standards.</p>
          <div className="flex items-center gap-4">
            <a
              href="https://c2pa.org"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-ink transition"
            >
              c2pa.org
            </a>
            <span>•</span>
            <a
              href="https://contentauthenticity.org"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-ink transition"
            >
              contentauthenticity.org
            </a>
            <span>•</span>
            <a
              href="https://github.com/TejaPriyan/is-this-real"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-ink transition"
            >
              GitHub
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
