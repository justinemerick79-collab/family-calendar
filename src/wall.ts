/** Is this device the wall screen? Set on the device itself: open the site once with ?wall, or use Settings. */
const KEY = 'family-calendar-wall';
const PI = 'family-calendar-pi';
const wall = new URLSearchParams(location.search).get('wall');
if (wall !== null) localStorage.setItem(KEY, '1');
if (wall === 'pi') localStorage.setItem(PI, '1');

export const isWall = () => localStorage.getItem(KEY) === '1';

/** Did `pi/wall-calendar` open this page? Only its browser may talk to the computer it runs on. Any other shows a question for that. */
export const onThePi = () => isWall() && localStorage.getItem(PI) === '1';

export function setWall(on: boolean) {
  if (on) localStorage.setItem(KEY, '1');
  else localStorage.removeItem(KEY);
  location.assign('/');
}
