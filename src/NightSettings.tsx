import { Help } from './Help';
import { useEffect, useState } from 'react';
import type { Backend } from './backend';
import type { Night } from './night';
import { TimeField } from './Pickers';
import type { FamilyNight } from './useNight';

/** The "Wall screen at night" part of Settings. It is for the family, not for one device, and is saved at once. */
export function NightSettings({ backend, night: { night, missed } }: { backend: Backend; night: FamilyNight }) {
  // What a person chose here, until the saved hours follow. Two equal times stay here and are never saved.
  const [draft, setDraft] = useState<Night | null>(null);
  const [error, setError] = useState('');
  useEffect(() => setDraft(null), [night]);
  const shown = draft ?? night;
  if (!shown) return null;

  const set = (change: Partial<Night>) => {
    const next = { ...shown, ...change };
    setDraft(next);
    if (next.from === next.until) return setError('Choose two different times.');
    setError('');
    // Do not wait: with no connection the change is sent later.
    backend.saveNight(next).catch((e: Error) => {
      setDraft(null);
      setError(`Not saved. ${e.message}`);
    });
  };

  return (
    <section className="setting" aria-label="Wall screen at night">
      <div className="titled"><h3>Wall screen at night</h3><Help about="Wall screen at night">In these hours the screen turns off after 5 minutes with no touch. A touch turns it on again.</Help></div>
      <div className="field"><button className="toggle" role="switch" aria-checked={shown.on} onClick={() => set({ on: !shown.on })}>Turn the screen off<b>{shown.on ? 'Yes' : 'No'}</b></button></div>
      {shown.on && (
        <>
          <div className="pair">
            <div className="field" role="group" aria-label="From">From<div className="when-row"><TimeField label="From" value={shown.from} onChange={(from) => set({ from })} /></div></div>
            <div className="field" role="group" aria-label="Until">Until<div className="when-row"><TimeField label="Until" value={shown.until} onChange={(until) => set({ until })} /></div></div>
          </div>
        </>
      )}
      {error && <p role="alert">{error}</p>}
      {missed && <p role="alert">The screen did not get the new times.</p>}
    </section>
  );
}
