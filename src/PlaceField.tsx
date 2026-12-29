import { useEffect, useRef, useState } from 'react';
import type { Place, PlaceSearch } from '../functions/src/types';
import type { Backend } from './backend';
import { placeText } from './places';

const PAUSE_MS = 400;

/** A location, with places from Google while a person types. Any other text is good too. */
export function PlaceField({ label = 'Location', backend, near, value, onChange, onWait }: {
  label?: string; backend: Backend; near: PlaceSearch['near']; value: string; onChange: (text: string) => void;
  /** True while the address of a tapped place is on its way. */
  onWait: (waits: boolean) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [places, setPlaces] = useState<Place[]>([]);
  const [error, setError] = useState('');
  const picked = useRef('');
  const pause = useRef<number | undefined>(undefined);
  // Counts what a person did. An answer to something older is not used.
  const turn = useRef(0);
  // The latest ones: a person can change another field while the address is on its way.
  const latest = useRef({ onChange, onWait });
  useEffect(() => void (latest.current = { onChange, onWait }));
  useEffect(() => () => {
    clearTimeout(pause.current);
    turn.current++;
    latest.current.onWait(false);
  }, []);

  // The list must not open below the edge, or behind the keyboard of a phone.
  const isOpen = places.length > 0;
  useEffect(() => {
    if (isOpen) box.current?.scrollIntoView({ block: 'start' });
  }, [isOpen]);

  function type(text: string) {
    onChange(text);
    setError('');
    onWait(false);
    clearTimeout(pause.current);
    const mine = ++turn.current;
    if (text.trim().length < 3 || (picked.current && text.includes(picked.current))) return setPlaces([]);
    pause.current = window.setTimeout(async () => {
      // With no answer this stays a normal text field.
      const found = await backend.findPlaces({ text: text.trim().slice(0, 200), near }).catch(() => []);
      if (mine === turn.current) setPlaces(found);
    }, PAUSE_MS);
  }

  async function pick(place: Place) {
    clearTimeout(pause.current);
    const mine = ++turn.current;
    setPlaces([]);
    onWait(true);
    try {
      const address = await backend.getPlace(place.id);
      if (mine !== turn.current) return;
      picked.current = address;
      latest.current.onChange(placeText(value, place, address));
    } catch {
      if (mine === turn.current) setError('The address did not load. Try again, or type it.');
    }
    if (mine === turn.current) latest.current.onWait(false);
  }

  return (
    <div className="place-field" ref={box}>
      <label className="field">{label}
        <input value={value} maxLength={1000} autoComplete="off" enterKeyHint="done" onChange={(e) => type(e.target.value)} />
      </label>
      {error && <p role="alert">{error}</p>}
      {isOpen && (
        <div className="places" role="group" aria-label="Places">
          {places.map((p) => <button key={p.id} onClick={() => pick(p)}>{p.name}<small>{p.area}</small></button>)}
          <p className="google" translate="no">Google Maps</p>
        </div>
      )}
    </div>
  );
}
