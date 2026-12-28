import type { ReactNode } from 'react';
import { pictureOf, type PictureName } from './pictures';
import type { Routine } from './routines';

/** On a sheet of 64 x 64, as the drawings of the season. The classes are the colors of `.art` in styles.css. */
const STEPS: Record<PictureName, ReactNode> = {
  teeth: <><g transform="rotate(-38 32 32)"><path className="white" d="M40 17h18v11H40z" /><path d="M46 17v11M52 17v11" /><path className="blue" d="M58 28v9H8a4.500 4.500 0 0 1 0-9z" /><path className="shine" d="M10 32.500h16" /></g><path className="white" d="M18 8a4 4 0 1 0 .1 0zM28 20a3 3 0 1 0 .1 0z" /></>,
  hair: <g transform="rotate(-38 32 32)"><path className="white" d="M8 36h30v10H8z" /><path d="M14 38v8M20 38v8M26 38v8M32 38v8" /><path className="purple" d="M8 22h30c4 0 5 3 8 3h12a4.500 4.500 0 0 1 0 9H46c-3 0-4 4-8 4H8a8 8 0 0 1 0-16z" /><path className="shine" d="M10 28h18" /></g>,
  laundry: <><path className="blue" d="M12 32c-2-12 8-18 16-12l6 12z" /><path className="pink" d="M26 32c0-14 14-20 24-10 3 3 3 7 2 10z" /><path className="orange" d="M6 31h52l-5 28H11z" /><path d="M20 39l1 12M32 39v12M44 39l-1 12" /></>,
  pajamas: <><path className="purple" d="M21 6L8 14l5 10 6-3v15h26V21l6 3 5-10-13-8c-3 5-19 5-22 0z" /><path className="purple" d="M20 40h24l2 20H35l-3-12-3 12H18z" /><path className="yellow" d="M31 18a5 5 0 1 0 5 7 6 6 0 0 1-5-7z" /></>,
  medicine: <><path className="orange" d="M16 20h32v36a3 3 0 0 1-3 3H19a3 3 0 0 1-3-3z" /><path className="white" d="M13 6h38v14H13zM16 29h32v21H16z" /><path className="redline" d="M32 33v13M25.500 39.500h13" /></>,
  bottle: <><path d="M36 10V4h8" /><path className="white" d="M23 10h18v9H23z" /><path className="blue" d="M20 19h24c3 4 3 8 3 12v25a4 4 0 0 1-4 4H21a4 4 0 0 1-4-4V31c0-4 0-8 3-12z" /><path className="white" d="M17 34h30v13H17z" /><path className="shine" d="M23 25v4" /></>,
  lunch: <><path d="M23 20v-9h18v9" /><path className="green" d="M10 20h44a4 4 0 0 1 4 4v30a4 4 0 0 1-4 4H10a4 4 0 0 1-4-4V24a4 4 0 0 1 4-4z" /><path d="M6 36h52" /><path className="yellow" d="M27 31h10v11H27z" /></>,
  homework: <><path className="white" d="M8 5h36v54H8z" /><path d="M15 16h22M15 26h22M15 36h12M15 46h9" /><path className="yellow" d="M51 22l8 6-22 28-9 4 1-10z" /><path className="pink" d="M51 22l4-5 8 6-4 5z" /></>,
  music: <><path className="purple" d="M22 12l32-7v10l-32 7z" /><path d="M22 20v30M54 12v31" /><ellipse className="purple" cx="14.500" cy="50" rx="8" ry="6.500" /><ellipse className="purple" cx="46.500" cy="43" rx="8" ry="6.500" /></>,
  screen: <><path className="brown" d="M8 9h48a3 3 0 0 1 3 3v34a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V12a3 3 0 0 1 3-3z" /><path className="blue" d="M11 15h42v28H11z" /><path d="M22 57h20M32 49v8" /><path className="redline" d="M20 19l24 20" /></>,
  toilet: <><path className="white" d="M10 6h16v28H10z" /><path d="M14 13h5" /><path className="white" d="M10 34h44c0 10-6 16-15 17l2 9H18l1-10c-5-3-9-8-9-16z" /><path className="blue" d="M24 27h31a2 2 0 0 1 2 2v5H24z" /></>,
  bath: <><path d="M12 34V14c0-9 12-9 12-1" /><path className="white" d="M4 34h56c0 14-6 21-15 21H19C10 55 4 48 4 34z" /><path d="M18 55l-3 5M46 55l3 5" /><path className="blue" d="M34 34a7 7 0 1 1 14 0zM24 34a5 5 0 1 1 10 0z" /></>,
  wash: <><path className="orange" d="M10 7h22v7h-7v8h-7v-8h-8z" /><path className="green" d="M12 22h19c4 0 6 3 6 7v26a4 4 0 0 1-4 4H10a4 4 0 0 1-4-4V29c0-4 2-7 6-7z" /><path className="white" d="M6 34h31v14H6z" /><circle className="blue" cx="50" cy="46" r="9" /><circle className="blue" cx="46" cy="25" r="6" /><circle className="blue" cx="57" cy="15" r="3.500" /></>,
  dishes: <><circle className="white" cx="29" cy="34" r="25" /><circle className="blue" cx="29" cy="34" r="14" /><path className="shine" d="M22 31c1-4 3-5 6-6" /><circle className="white" cx="52" cy="13" r="7" /><circle className="white" cx="57" cy="28" r="4" /></>,
  table: <><path className="red" d="M3 12h58v40H3z" /><circle className="white" cx="32" cy="32" r="14" /><circle cx="32" cy="32" r="8" /><path className="shine" d="M11 20v24M53 20v24" /><path className="shine" d="M7.500 20v7h7v-7" /></>,
  pet: <><path className="orange" d="M12 8l12 9c5-2 11-2 16 0l12-9 2 26c0 14-10 23-22 23S10 48 10 34z" /><path className="ink" d="M23 32a2.500 3 0 1 0 .1 0zM41 32a2.500 3 0 1 0 .1 0z" /><path className="pink" d="M29 41h6l-3 4z" /><path d="M32 45c0 4-5 5-7 2M32 45c0 4 5 5 7 2M14 41l-9-2M14 46l-8 3M50 41l9-2M50 46l8 3" /></>,
  toys: <><path className="yellow" d="M20 8h24v24H20z" /><path className="red" d="M6 34h25v25H6z" /><path className="blue" d="M33 34h25v25H33z" /><circle className="white" cx="18.500" cy="46.500" r="6" /><path className="white" d="M45.500 40l7 12h-14z" /><path className="white" d="M27 15h10v10H27z" /></>,
  backpack: <><path d="M24 14c0-10 16-10 16 0" /><path className="red" d="M14 28c0-10 7-15 18-15s18 5 18 15v31H14z" /><path className="orange" d="M20 38h24v15H20z" /><path d="M20 43h24M32 43v4" /><path className="brown" d="M9 36h5v18H9zM50 36h5v18h-5z" /></>,
  book: <><path className="blue" d="M4 14h56v41H4z" /><path className="white" d="M32 16c-7-6-16-7-24-6v39c8-1 17 0 24 6 7-6 16-7 24-6V10c-8-1-17 0-24 6z" /><path d="M32 16v39M14 20c4 0 8 1 12 3M14 30c4 0 8 1 12 3M50 20c-4 0-8 1-12 3M50 30c-4 0-8 1-12 3" /></>,
  sleep: <><path className="yellow" d="M28 14A24 24 0 1 0 50 48 21 21 0 0 1 28 14z" /><path className="blueline" d="M44 6h14L44 22h14M38 28h9l-9 10h9" /></>,
  bed: <><path className="brown" d="M5 14h6v44H5zM53 32h6v26h-6z" /><path className="white" d="M11 32h14v10H11z" /><path className="purple" d="M22 30h31v18H22z" /><path className="white" d="M22 30h8v18h-8z" /><path className="brown" d="M11 46h42v7H11z" /></>,
  shoes: <><path className="red" d="M6 20c6 5 13 4 17-3l13 14c5 5 11 4 17 6 5 2 6 6 6 11H6z" /><path className="white" d="M4 47h56v5a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z" /><path d="M26 30l6-5M31 35l6-5M14 47c0-8-4-9-8-10" /></>,
  coat: <><path className="orange" d="M22 8L9 16 3 47h9l3-14v26h34V33l3 14h9l-6-31-13-8z" /><path className="brown" d="M22 8c2 8 18 8 20 0l3 4c-3 11-23 11-26 0z" /><path d="M32 18v41M21 45h6M37 45h6" /></>,
  clothes: <><path className="blue" d="M22 9L6 19l7 13 6-3v27h26V29l6 3 7-13L42 9c-3 7-17 7-20 0z" /><path className="yellow" d="M32 28l3 6 6 1-4 5 1 6-6-3-6 3 1-6-4-5 6-1z" /></>,
  breakfast: <><path d="M24 22c-4-5 4-7 0-13M34 22c-4-5 4-7 0-13" /><path className="yellow" d="M12 33c2-9 36-9 40 0z" /><path className="red" d="M6 33h52c0 14-9 23-19 24v3H25v-3C15 56 6 47 6 33z" /></>,
};

const PARTS: Record<Routine['part'], ReactNode> = {
  morning: <><path className="yellowline" d="M32 4v7M32 53v7M4 32h7M53 32h7M12 12l5 5M47 47l5 5M52 12l-5 5M17 47l-5 5" /><circle className="yellow" cx="32" cy="32" r="14" /></>,
  afternoon: <><path className="orangeline" d="M32 9v8M8 42h7M49 42h7M14 21l6 6M50 21l-6 6" /><path className="orange" d="M17 46a15 15 0 1 1 30 0z" /><path d="M5 47h54M15 55h34" /></>,
  evening: <path className="yellow" d="M40 6A27 27 0 1 0 58 42 23 23 0 0 1 40 6z" />,
};

const Art = ({ children }: { children: ReactNode }) => <svg className="art" viewBox="0 0 64 64" aria-hidden="true">{children}</svg>;

/** Only a help: the words are always next to it, so a screen reader does not say it. */
export function StepPicture({ step }: { step: { text: string; picture: string } }) {
  const name = pictureOf(step);
  return name ? <Art>{STEPS[name]}</Art> : <b className="letter" aria-hidden="true">{[...step.text.trim()][0]?.toUpperCase()}</b>;
}
export const PartPicture = ({ part }: { part: Routine['part'] }) => <Art>{PARTS[part]}</Art>;
