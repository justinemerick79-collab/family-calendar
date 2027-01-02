import { childrenOf } from './lists';
import { messageOf } from './backend';
import { useContext, useState } from 'react';
import type { Backend } from './backend';
import { COLORS, colorOf, SHOW_CATEGORIES, type Category } from './categories';
import { useUnsaved } from './left';
import { NightSettings } from './NightSettings';
import { FamilySettings, PeopleContext } from './People';
import type { SpendFrom } from './stars';
import { useStars } from './useStars';
import { Help } from './Help';
import { Sheet } from './Sheet';
import type { LookChoice } from './theme';
import { WeatherSettings } from './Weather';
import type { Town } from './forecast';
import { HOLIDAY_CHOICES } from './holidays';
import { LinkedSettings } from './LinkedSettings';
import { SchoolSettings } from './SchoolSettings';
import type { FamilyHolidays } from './useHolidays';
import type { FamilyLinked } from './useLinked';
import type { FamilySchools } from './useSchools';
import type { DeviceSeason } from './useSeason';
import type { FamilyNight } from './useNight';
import { isWall, setWall } from './wall';

const LOOKS: [LookChoice, string][] = [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark']];

interface Props {
  backend: Backend;
  town: Town | null | undefined;
  night: FamilyNight;
  holidays: FamilyHolidays;
  schools: FamilySchools;
  linked: FamilyLinked;
  season: DeviceSeason;
  categories: Category[];
  look: LookChoice;
  onLook: (look: LookChoice) => void;
  onClose: () => void;
}

export function SettingsSheet({ backend, town, night, holidays, schools, linked, season, categories, look, onLook, onClose }: Props) {
  const [names, setNames] = useState<Record<string, string>>(() => Object.fromEntries(categories.map((c) => [c.colorId, c.name])));
  const [error, setError] = useState('');
  // An empty name and no name are the same.
  useUnsaved(Object.keys(COLORS).map((colorId) => names[colorId] ?? ''));

  async function save() {
    try {
      await backend.saveCategories(
        Object.keys(COLORS).map((colorId) => ({ colorId, name: names[colorId]?.trim() ?? '' })).filter((c) => c.name),
      );
      onClose();
    } catch (e) {
      setError(`Not saved. ${messageOf(e)}`);
    }
  }

  return (
    <Sheet title="Settings" onClose={onClose} action={SHOW_CATEGORIES ? <button className="primary" onClick={save}>Save</button> : undefined}>
      {error && <p className="banner" role="alert">{error}</p>}
      <FamilySettings backend={backend} />
      <SchoolSettings backend={backend} family={schools} />
      <LinkedSettings backend={backend} categories={categories} family={linked} />
      {SHOW_CATEGORIES && <section className="setting" aria-label="Categories">
        <h3>Categories</h3>
        <p className="quiet">Name the colors you use. A color with no name is not offered when you add an event.</p>
        <div className="category-names">
          {Object.entries(COLORS).map(([colorId, label]) => (
            <label key={colorId}>
              <i style={{ background: colorOf(colorId).dot }} />
              <input aria-label={`${label} category`} placeholder={label} maxLength={20} value={names[colorId] ?? ''} onChange={(e) => setNames({ ...names, [colorId]: e.target.value })} />
            </label>
          ))}
        </div>
      </section>}
      <WeatherSettings backend={backend} town={town} />
      <section className="setting" aria-label="Place search">
        <h3>Place search</h3>
        {/* Google asks for this notice. The wall never opens another site. */}
        <p className="credit">Place search uses <span translate="no">Google Maps</span>.{!isWall() && <> <a href="https://maps.google.com/help/terms_maps/" target="_blank" rel="noreferrer">Google’s terms</a> · <a href="https://policies.google.com/privacy" target="_blank" rel="noreferrer">Privacy policy</a></>}</p>
      </section>
      <NightSettings backend={backend} night={night} />
      <section className="setting" aria-label="This device">
        <h3>This device</h3>
        <div className="field" role="group" aria-label="Look">Look
          <div className="options">
            {LOOKS.map(([value, label]) => <button key={value} aria-pressed={look === value} onClick={() => onLook(value)}>{label}</button>)}
          </div>
        </div>
        <div className="field" role="group" aria-label="Seasonal look">Seasonal look
          <div className="options">
            {[true, false].map((on) => <button key={String(on)} aria-pressed={season.on === on} onClick={() => season.choose(on)}>{on ? 'On' : 'Off'}</button>)}
          </div>
        </div>
        <div className="field" role="group" aria-label="US holidays">US holidays
          <div className="options">
            {HOLIDAY_CHOICES.map(([value, label]) => <button key={value} aria-pressed={holidays.choice === value} onClick={() => holidays.choose(value)}>{label}</button>)}
          </div>
        </div>
        {!isWall() && <StarSetting backend={backend} />}
        <div className="row">
          <button aria-pressed={isWall()} onClick={() => setWall(!isWall())}>{isWall() ? 'Stop using as the wall screen' : 'Use as the wall screen'}</button>
          <Help about="The wall screen">The wall screen gets its own touch keyboard and larger date and time buttons.</Help>
          <button onClick={() => backend.signOut()}>Sign out</button>
        </div>
      </section>
    </Sheet>
  );
}

/** Who spends the stars. The wall does not offer it, because the children use the wall. */
function StarSetting({ backend }: { backend: Backend }) {
  const settings = useStars(backend);
  const hasChildren = childrenOf(useContext(PeopleContext)).length > 0;
  if (!settings || !hasChildren) return null;
  const choices: [SpendFrom, string][] = [['child', 'By each child'], ['household', 'By the household']];
  return (
    <div className="field" role="group" aria-label="Stars are spent">Stars are spent
      <div className="options">
        {choices.map(([value, label]) => <button key={value} aria-pressed={settings.spendFrom === value} onClick={() => void backend.saveStars({ spendFrom: value }).catch(() => {})}>{label}</button>)}
      </div>
    </div>
  );
}
