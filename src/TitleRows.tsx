import type { ReactNode } from 'react';
import { FoodMark, type Food } from './FoodMark';

export interface TitleRow { id: string; name: string; line?: ReactNode; food?: Food; off?: boolean; after?: ReactNode }

/**
 * A list of titles (owner, 2027-01-01): recipes, dishes, requests, places. Not for short fixed choices, which stay buttons in a row.
 * The mark says what a tap does, so no sentence has to: an arrow opens, a circle picks one, a square ticks several.
 * `plain` has no mark: a tap takes the row, and the list goes away.
 * A row with `off` is only shown. `after` is a second button at the end of a line.
 */
export function TitleRows({ kind, label, rows, chosen = [], disabled, onTap }: { kind: 'open' | 'one' | 'many' | 'plain'; label: string; rows: TitleRow[]; chosen?: string[]; disabled?: boolean; onTap: (id: string) => void }) {
  const role = kind === 'one' ? 'radio' : kind === 'many' ? 'checkbox' : undefined;
  return (
    <div className={`title-rows ${kind}`} role={kind === 'one' ? 'radiogroup' : 'group'} aria-label={label}>
      {rows.map((row) => (
        <div className="title-line" key={row.id}>
          <button role={row.off ? undefined : role} aria-checked={role && !row.off ? chosen.includes(row.id) : undefined} disabled={disabled || row.off} onClick={() => onTap(row.id)}>
            {row.food && <FoodMark food={row.food} />}
            <span className="title"><b>{row.name}</b>{row.line && <> <small>{row.line}</small></>}</span>
            <i className="sign" aria-hidden="true" />
          </button>
          {row.after}
        </div>
      ))}
    </div>
  );
}
