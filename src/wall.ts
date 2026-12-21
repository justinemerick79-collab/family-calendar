/** Is this device the wall screen? Set on the device itself: open the site once with ?wall, or use Settings. */
const KEY = 'family-calendar-wall';
if (new URLSearchParams(location.search).has('wall')) localStorage.setItem(KEY, '1');

export const isWall = () => localStorage.getItem(KEY) === '1';

export function setWall(on: boolean) {
  if (on) localStorage.setItem(KEY, '1');
  else localStorage.removeItem(KEY);
  location.assign('/');
}
