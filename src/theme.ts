import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { isWall } from './wall';

export type Look = 'light' | 'dark';
export type LookChoice = 'auto' | Look;
/** `temp` is a one-tap change while the choice is Auto. It ends when the automatic look is no longer `autoWas`. */
export interface LookSetting {
  choice: LookChoice;
  temp?: { look: Look; autoWas: Look };
}

/** index.html reads this key and repeats these rules, so that the first paint is right. Change both together. */
const KEY = 'family-calendar-look';
const DAY_STARTS = 7;
const NIGHT_STARTS = 19;
/** The color around the app on a phone: --bg of each look. */
const BROWSER_COLOR: Record<Look, string> = { light: '#ffffff', dark: '#1d2024' };

/** The wall has no day and night setting of its own, so it uses the clock. Other devices follow their own setting. */
function autoLook(wall: boolean, hour: number, deviceIsDark: boolean): Look {
  if (wall) return hour >= DAY_STARTS && hour < NIGHT_STARTS ? 'light' : 'dark';
  return deviceIsDark ? 'dark' : 'light';
}

function lookFor({ choice, temp }: LookSetting, auto: Look): Look {
  if (choice !== 'auto') return choice;
  return temp?.autoWas === auto ? temp.look : auto;
}

/** The one-tap button. With a fixed choice it changes the choice; with Auto it lasts until the next automatic change. */
function switchLook(setting: LookSetting, auto: Look): LookSetting {
  const look = lookFor(setting, auto) === 'dark' ? 'light' : 'dark';
  if (setting.choice !== 'auto') return { choice: look };
  return look === auto ? { choice: 'auto' } : { choice: 'auto', temp: { look, autoWas: auto } };
}

function read(): LookSetting {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (['auto', 'light', 'dark'].includes(saved?.choice)) return saved;
  } catch {
    // Unreadable or blocked storage means Auto.
  }
  return { choice: 'auto' };
}

const darkDevice = matchMedia('(prefers-color-scheme: dark)');
const watchDevice = (changed: () => void) => {
  darkDevice.addEventListener('change', changed);
  return () => darkDevice.removeEventListener('change', changed);
};

export function useLook(now: Date) {
  const [setting, setSetting] = useState(read);
  const deviceIsDark = useSyncExternalStore(watchDevice, () => darkDevice.matches);
  const auto = autoLook(isWall(), now.getHours(), deviceIsDark);
  const look = lookFor(setting, auto);

  const save = useCallback((next: LookSetting) => {
    setSetting(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // The change still works until the app closes.
    }
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = look;
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', BROWSER_COLOR[look]);
  }, [look]);
  // An ended one-tap change must not come back the next day.
  useEffect(() => {
    if (setting.temp && setting.temp.autoWas !== auto) save({ choice: 'auto' });
  }, [setting, auto, save]);

  return { look, choice: setting.choice, choose: (choice: LookChoice) => save({ choice }), toggle: () => save(switchLook(setting, auto)) };
}
