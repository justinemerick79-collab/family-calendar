import { useState } from 'react';
import type { Backend } from './backend';
import { COLORS, type Category } from './categories';
import { Sheet } from './Sheet';
import { isWall, setWall } from './wall';

export function SettingsSheet({ backend, categories, onClose }: { backend: Backend; categories: Category[]; onClose: () => void }) {
  const [names, setNames] = useState<Record<string, string>>(() => Object.fromEntries(categories.map((c) => [c.colorId, c.name])));
  const [error, setError] = useState('');

  async function save() {
    try {
      await backend.saveCategories(
        Object.keys(COLORS).map((colorId) => ({ colorId, name: names[colorId]?.trim() ?? '' })).filter((c) => c.name),
      );
      onClose();
    } catch (e) {
      setError(`Not saved. ${e instanceof Error ? e.message : e}`);
    }
  }

  return (
    <Sheet title="Settings" onClose={onClose} action={<button className="primary" onClick={save}>Save</button>}>
      {error && <p className="banner" role="alert">{error}</p>}
      <h3>Categories</h3>
      <p className="quiet">Name the colors you use. A color with no name is not offered when you add an event.</p>
      <div className="category-names">
        {Object.entries(COLORS).map(([colorId, color]) => (
          <label key={colorId}>
            <i style={{ background: color.fill }} />
            <input aria-label={`${color.label} category`} placeholder={color.label} maxLength={20} value={names[colorId] ?? ''} onChange={(e) => setNames({ ...names, [colorId]: e.target.value })} />
          </label>
        ))}
      </div>
      <h3>This device</h3>
      <div className="row">
        <button aria-pressed={isWall()} onClick={() => setWall(!isWall())}>{isWall() ? 'Stop using as the wall screen' : 'Use as the wall screen'}</button>
        <button onClick={() => backend.signOut()}>Sign out</button>
      </div>
      <p className="quiet">The wall screen gets its own touch keyboard and larger date and time buttons.</p>
    </Sheet>
  );
}
