import { useState } from 'react';
import type { Backend } from './backend';
import { format } from './dates';
import { SkyIcon } from './Icons';
import { useUnsaved } from './left';
import { Sheet } from './Sheet';
import { TitleRows } from './TitleRows';
import { useOnline } from './useOnline';
import type { FamilyWeather } from './useWeather';
import { isWall } from './wall';
import { chanceText, degrees, skyIcon, skyWords, weatherAt, type Town } from './forecast';

const dayName = (day: string) => format(day, { weekday: 'long' });

/** The weather next to the clock. A tap opens the hours and the days. */
export function Weather({ weather: { town, weather, failed, again }, now }: { weather: FamilyWeather; now: Date }) {
  const [open, setOpen] = useState(false);
  const [trying, setTrying] = useState(false);
  const online = useOnline();
  const shown = weather && weatherAt(weather, now.getTime());
  // Nothing until the answer or a failure. Without this, "No weather" flashes when the saved copy is from yesterday.
  if (!town || (!shown && !failed)) return null;
  const words = shown && skyWords(shown.now.code)!;
  return (
    <>
      <button className="weather" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        {shown ? (
          <>
            <span className="weather-now"><SkyIcon sky={skyIcon(shown.now.code, shown.now.light)} />{degrees(shown.now.temp)}<span className="sr-only">, {words}. </span></span>
            <span className="weather-more">
              {shown.today && <span>High {degrees(shown.today.high)}, low {degrees(shown.today.low)}</span>}
              {shown.chance && <span><span className="sr-only">. </span>{shown.chance}</span>}
              {shown.from && <span className="from"><span className="sr-only">. </span>{shown.from}</span>}
            </span>
          </>
        ) : 'No weather'}
      </button>
      {open && (
        <Sheet kind="card" title="Weather" onClose={() => setOpen(false)}>
          {shown ? (
            <>
              <p className="weather-now"><SkyIcon sky={skyIcon(shown.now.code, shown.now.light)} /><span>{degrees(shown.now.temp)}, {words!.toLowerCase()}</span></p>
              {shown.from && <p className="quiet">{shown.from}</p>}
              <h3>Next hours</h3>
              <ul className="weather-hours">
                {shown.hours.map((h) => (
                  <li key={h.at}>
                    <small>{h.name}</small>
                    <SkyIcon sky={skyIcon(h.code, h.light)} /><span className="sr-only">{skyWords(h.code)}</span>
                    <b>{degrees(h.temp)}</b>
                    <small>{chanceText(h.chance)}</small>
                  </li>
                ))}
              </ul>
              <h3>Next days</h3>
              <ul className="weather-days">
                {shown.days.map((d) => (
                  <li key={d.day}>
                    <span>{dayName(d.day)}</span>
                    <SkyIcon sky={skyIcon(d.code)} /><span className="sr-only">{skyWords(d.code)}</span>
                    <small>{chanceText(d.chance)}</small>
                    <b><span className="sr-only">High </span>{degrees(d.high)}</b>
                    <span className="quiet"><span className="sr-only">Low </span>{degrees(d.low)}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <>
              <p>{online ? 'No weather now.' : 'You are offline.'}</p>
              <button disabled={trying} onClick={() => { setTrying(true); void again().finally(() => setTrying(false)); }}>{trying ? 'Trying…' : 'Try again'}</button>
            </>
          )}
          <p className="credit">Weather by {isWall() ? 'Open-Meteo.com' : <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo.com</a>}</p>
        </Sheet>
      )}
    </>
  );
}

/** The "Weather" part of Settings. The town is for all devices, and is saved at once. */
export function WeatherSettings({ backend, town }: { backend: Backend; town: Town | null | undefined }) {
  const [text, setText] = useState('');
  const [found, setFound] = useState<Town[] | null>(null);
  const [finding, setFinding] = useState(false);
  const [error, setError] = useState('');

  useUnsaved(text);

  async function find() {
    if (!text.trim() || finding) return;
    setError('');
    setFound(null);
    if (!navigator.onLine) return setError('You are offline.');
    setFinding(true);
    try {
      const towns = await backend.findTowns(text.trim());
      setFound(towns);
      if (!towns.length) setError('No place found. Check the name.');
    } catch {
      setError('The search did not answer. Try again.');
    } finally {
      setFinding(false);
    }
  }
  const choose = (next: Town | null) => {
    setError('');
    setFound(null);
    setText('');
    // Do not wait: with no connection the change is sent later.
    backend.saveTown(next).catch((e: Error) => setError(`Not saved. ${e.message}`));
  };

  return (
    <section className="setting" aria-label="Weather">
      <h3>Weather</h3>
      {town && <div className="setting-head"><p>{town.name}</p><button className="lose" onClick={() => choose(null)}>Remove town</button></div>}
      <form className="add-row" onSubmit={(e) => { e.preventDefault(); void find(); }}>
        <input aria-label="Town or ZIP code" placeholder={town ? 'Another town or ZIP code' : 'Town or ZIP code'} maxLength={60} autoComplete="off" value={text} onChange={(e) => setText(e.target.value)} />
        <button disabled={finding || !text.trim()}>{finding ? 'Finding…' : 'Find'}</button>
      </form>
      {error && <p role="alert">{error}</p>}
      {found && found.length > 0 && (
        <>
          <TitleRows kind="one" label="Places" rows={found.map((t) => ({ id: `${t.latitude},${t.longitude}`, name: t.name }))}
            onTap={(id) => choose(found.find((t) => `${t.latitude},${t.longitude}` === id)!)} />
          <p className="credit">Places by GeoNames</p>
        </>
      )}
    </section>
  );
}
