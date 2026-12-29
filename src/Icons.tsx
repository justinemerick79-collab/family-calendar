import type { Sky } from './forecast';

/** Drawn here because text symbols such as ⚙ look different on each device. */
const Icon = ({ children }: { children: React.ReactNode }) => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);

export const SunIcon = () => (
  <Icon>
    <circle cx="12" cy="12" r="4.2" />
    <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
  </Icon>
);
export const MoonIcon = () => (
  <Icon>
    <path d="M20 14.2A8.3 8.3 0 0 1 9.8 4a8.3 8.3 0 1 0 10.2 10.2Z" />
  </Icon>
);
export const TimerIcon = () => (
  <Icon>
    <circle cx="12" cy="13.5" r="7.5" />
    <path d="M9.5 2.5h5M12 13.5V9M18 6.5l1.2-1.2" />
  </Icon>
);
export const SettingsIcon = () => (
  <Icon>
    <path d="M3.5 8h8M17.5 8h3M3.5 16h3M12.5 16h8" />
    <circle cx="14.5" cy="8" r="2.8" />
    <circle cx="9.5" cy="16" r="2.8" />
  </Icon>
);
export const StarIcon = () => (
  <svg className="star" viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 3.2l2.7 5.6 6.1.8-4.5 4.3 1.1 6.1-5.4-3-5.4 3 1.1-6.1-4.5-4.3 6.1-.8Z" />
  </svg>
);
export const CalendarIcon = () => (
  <Icon>
    <rect x="3.5" y="5" width="17" height="15.5" rx="3" />
    <path d="M3.5 10h17M8 2.8v4M16 2.8v4" />
  </Icon>
);
export const ChoresIcon = () => (
  <Icon>
    <circle cx="12" cy="12" r="8.7" />
    <path d="M8 12.4l2.7 2.7 5.4-5.9" />
  </Icon>
);
export const GroceriesIcon = () => (
  <Icon>
    <path d="M4 9.5h16l-1.6 9a2.4 2.4 0 0 1-2.4 2H8a2.4 2.4 0 0 1-2.4-2ZM8 9.5l3-6M16 9.5l-3-6" />
  </Icon>
);
export const DinnerIcon = () => (
  <Icon>
    <path d="M7.5 3v18M4.5 3v5a3 3 0 0 0 6 0V3M17.5 21V3c-2.4 1.6-3.4 5-3.4 10h3.4" />
  </Icon>
);
/** The page with its sidebar. */
export const SidebarIcon = () => (
  <Icon>
    <rect x="3" y="4.5" width="18" height="15" rx="3" />
    <path d="M14.5 4.5v15" />
  </Icon>
);
export const TrashIcon = () => (
  <Icon>
    <path d="M4 6.5h16M9.5 6.5V4.2a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v2.3M6 6.5l.9 12.6a1.7 1.7 0 0 0 1.7 1.6h6.8a1.7 1.7 0 0 0 1.7-1.6L18 6.5M10 10.8v5.7M14 10.8v5.7" />
  </Icon>
);
/** For a birthday. */
export const CakeIcon = () => (
  <Icon>
    <path d="M4 20.5h16M5.5 20.5v-6a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v6M5.5 16c1.1 1.2 2.2 1.2 3.3 0 1.1 1.2 2.1 1.2 3.2 0 1.1 1.2 2.1 1.2 3.2 0 1.1 1.2 2.2 1.2 3.3 0M12 12.5V8.8M12 5.6c-1-1-.6-1.9 0-2.9.6 1 1 1.9 0 2.9Z" />
  </Icon>
);
export const NotesIcon = () => (
  <Icon>
    <path d="M5.5 3.5h13a1.5 1.5 0 0 1 1.5 1.5v9.5l-6 6H5.5A1.5 1.5 0 0 1 4 19V5a1.5 1.5 0 0 1 1.5-1.5ZM20 14.5h-6v6M8 8.5h8M8 12.5h4" />
  </Icon>
);

const CLOUD = 'M7.3 17.5a4 4 0 0 1-.4-8 5.6 5.6 0 0 1 10.8 1.3 3.4 3.4 0 0 1-.4 6.7Z';
const LOW_CLOUD = 'M8.6 19.5a3.5 3.5 0 0 1-.3-7 4.9 4.9 0 0 1 9.4 1.1 3 3 0 0 1-.3 5.9Z';
const HIGH_CLOUD = 'M7.3 14.5a4 4 0 0 1-.4-8 5.6 5.6 0 0 1 10.8 1.3 3.4 3.4 0 0 1-.4 6.7Z';
const SKIES: Record<Exclude<Sky, 'sun' | 'moon'>, string[]> = {
  cloud: [CLOUD],
  'sun-cloud': [LOW_CLOUD, 'M5.2 10.6a4 4 0 0 1 6.4-3.6M8.8 1.8v1.7M2.4 4.4l1.2 1.2M.9 10.8h1.7M15.2 4.4 14 5.6'],
  'moon-cloud': [LOW_CLOUD, 'M5.2 11.2A5.4 5.4 0 0 1 9 2.6a5 5 0 0 0 4.6 5.2'],
  fog: ['M4 7h11M8 11.5h12M4 16h10M17.5 16H20M8 20.5h8'],
  rain: [HIGH_CLOUD, 'M8.5 18l-1 3M12.7 18l-1 3M16.9 18l-1 3'],
  snow: [HIGH_CLOUD, 'M8 18v.01M12.2 18v.01M16.4 18v.01M10 21.3v.01M14.3 21.3v.01'],
  storm: [HIGH_CLOUD, 'M12.8 13.2l-2.6 4.2h3.6l-2.4 4.1'],
};
/** The sky, in the color of the text: colors are for events. */
export const SkyIcon = ({ sky }: { sky: Sky }) =>
  sky === 'sun' ? <SunIcon /> : sky === 'moon' ? <MoonIcon /> : <Icon>{SKIES[sky].map((d) => <path key={d} d={d} />)}</Icon>;
