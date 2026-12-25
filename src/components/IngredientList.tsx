import type { IngredientView } from '../lib/types';
import { Icon } from './Icons';
import { Badge, SectionHeader } from './ui';

export interface IngredientListProps {
  ingredients: IngredientView[];
}

export function IngredientList({ ingredients }: IngredientListProps) {
  if (ingredients.length === 0) return null;

  return (
    <div className="card p-6">
      <SectionHeader
        icon="layers"
        title="Input Ingredients & Sources"
        count={ingredients.length}
        description="Source images, parent layers, or media assembled into this final file"
      />

      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
        {ingredients.map((ing) => (
          <div
            key={ing.id}
            className="flex gap-3.5 rounded-xl border border-line bg-sunken/40 p-4 transition hover:bg-sunken/70"
          >
            {ing.thumbnailUrl ? (
              <img
                src={ing.thumbnailUrl}
                alt={ing.title}
                className="h-16 w-16 shrink-0 rounded-lg object-cover border border-line"
              />
            ) : (
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg border border-line bg-surface text-muted">
                <Icon name="image" size={24} />
              </div>
            )}

            <div className="flex-1 min-w-0 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <h4 className="truncate font-display font-semibold text-sm text-ink" title={ing.title}>
                  {ing.title}
                </h4>
                {ing.hasProvenance && (
                  <Badge variant="ok" icon="shieldCheck" className="text-[10px] px-1.5 py-0.5">
                    Credentials
                  </Badge>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                <span className="rounded bg-surface px-1.5 py-0.5 border border-line/60 font-medium">
                  {ing.relationshipLabel}
                </span>
                {ing.format && <span className="font-mono text-[11px]">{ing.format}</span>}
              </div>

              {ing.problems.length > 0 && (
                <div className="mt-2 space-y-1 text-xs text-warn">
                  {ing.problems.map((p, i) => (
                    <div key={i} className="flex items-center gap-1.5">
                      <Icon name="alert" size={13} className="shrink-0" />
                      <span>{p}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
