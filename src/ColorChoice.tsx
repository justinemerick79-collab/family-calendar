import { COLORS, colorOf, type Category } from './categories';

/** The categories as buttons, or none. */
export function ColorChoice({ label, categories, value, onChange }: { label: string; categories: Category[]; value: string | null; onChange: (colorId: string | null) => void }) {
  // An event colored in Google Calendar keeps its color even if that color has no name here.
  const unnamed = value && !categories.some((c) => c.colorId === value);
  const choices = [{ colorId: null, name: 'None' }, ...categories, ...(unnamed ? [{ colorId: value, name: COLORS[value] ?? 'Other' }] : [])];
  return (
    <div className="field" role="group" aria-label={label}>{label}
      <div className="options">
        {choices.map((c) => (
          <button key={c.colorId ?? 'none'} aria-pressed={value === c.colorId} onClick={() => onChange(c.colorId)}>
            <i style={{ background: colorOf(c.colorId).dot }} />{c.name}
          </button>
        ))}
      </div>
    </div>
  );
}
