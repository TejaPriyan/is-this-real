import { formatDateTime } from '../lib/format';
import type { SignerInfo, ToolInfo } from '../lib/types';
import { Badge, SectionHeader } from './ui';

export interface SignerCardProps {
  signer: SignerInfo | null;
  tool: ToolInfo | null;
}

export function SignerCard({ signer, tool }: SignerCardProps) {
  if (!signer && !tool) return null;

  const trustBadge = () => {
    if (!signer) return null;
    switch (signer.trust) {
      case 'trusted':
        return (
          <Badge variant="ok" icon="shieldCheck">
            Trusted Signer
          </Badge>
        );
      case 'untrusted':
        return (
          <Badge variant="warn" icon="alert">
            Signer Not in Trust List
          </Badge>
        );
      default:
        return (
          <Badge variant="neutral" icon="help">
            Trust Not Checked
          </Badge>
        );
    }
  };

  return (
    <div className="card p-6">
      <SectionHeader
        icon="user"
        title="Signing & Attribution"
        description="Who signed these credentials and what software or device was used"
        action={trustBadge()}
      />

      <div className="mt-5 grid grid-cols-1 gap-6 sm:grid-cols-2">
        {signer && (
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-muted">
              Signer Information
            </h4>
            <div className="rounded-xl border border-line bg-sunken/40 p-4 space-y-2.5">
              <div>
                <span className="text-xs text-muted block">Signed by</span>
                <span className="font-display font-bold text-ink text-base">
                  {signer.name}
                </span>
                {signer.commonName && signer.commonName !== signer.name && (
                  <span className="text-xs text-muted block mt-0.5 font-mono">
                    CN: {signer.commonName}
                  </span>
                )}
              </div>

              {signer.signedAt && (
                <div>
                  <span className="text-xs text-muted block">Signing Time</span>
                  <span className="text-xs font-semibold text-ink">
                    {formatDateTime(signer.signedAt)}
                  </span>
                </div>
              )}

              {signer.algorithm && (
                <div>
                  <span className="text-xs text-muted block">Algorithm</span>
                  <span className="font-mono text-xs text-ink">{signer.algorithm}</span>
                </div>
              )}

              {signer.serial && (
                <div>
                  <span className="text-xs text-muted block">Certificate Serial</span>
                  <span className="font-mono text-[11px] text-muted truncate block max-w-full" title={signer.serial}>
                    {signer.serial}
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        {tool && (
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-muted">
              Software / Device
            </h4>
            <div className="rounded-xl border border-line bg-sunken/40 p-4 space-y-2.5">
              <div>
                <span className="text-xs text-muted block">Tool / Generator</span>
                <span className="font-display font-bold text-ink text-base">
                  {tool.name ? `${tool.name} ${tool.version ?? ''}`.trim() : tool.raw ?? 'Unknown tool'}
                </span>
              </div>

              {tool.device && (
                <div>
                  <span className="text-xs text-muted block">Device / Camera</span>
                  <span className="text-xs font-semibold text-ink">{tool.device}</span>
                </div>
              )}

              {tool.title && (
                <div>
                  <span className="text-xs text-muted block">Declared Title</span>
                  <span className="text-xs text-ink">{tool.title}</span>
                </div>
              )}

              {tool.raw && tool.name && tool.raw !== tool.name && (
                <div>
                  <span className="text-xs text-muted block">Claim Generator Identifier</span>
                  <span className="font-mono text-[11px] text-muted truncate block" title={tool.raw}>
                    {tool.raw}
                  </span>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
