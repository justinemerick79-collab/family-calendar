import type { CSSProperties, ReactNode } from 'react';
import type { Season } from './seasons';

const pumpkin = <><path className="brown" d="M30 20c0-6 1-9 6-13l5 4c-4 2-4 5-4 9z" /><ellipse className="orange" cx="17" cy="39" rx="12" ry="17" /><ellipse className="orange" cx="47" cy="39" rx="12" ry="17" /><ellipse className="orange" cx="32" cy="39" rx="12" ry="19" /></>;
const cane = 'M22 58V23a11 11 0 0 1 22 0v5';

/** Our own drawings, on a sheet of 64 x 64. Each class is a color or a kind of line in styles.css. */
const DRAWINGS = {
  acorn: <><path d="M32 13V5" /><path className="yellow" d="M17 29h30c0 15-6 23-15 30-9-7-15-15-15-30z" /><path className="brown" d="M12 29c0-10 9-17 20-17s20 7 20 17z" /></>,
  apple: <><path className="red" d="M32 20c-6-5-23-4-23 14 0 13 9 26 17 26 3 0 4-1 6-1s3 1 6 1c8 0 17-13 17-26 0-18-17-19-23-14z" /><path d="M32 20c0-6-1-10-4-14" /><path className="green" d="M34 13c2-7 9-10 16-8-1 7-8 11-16 8z" /></>,
  ball: <><circle className="white" cx="32" cy="32" r="26" /><path className="red" d="M32 32C22 24 14 20 9 20A26 26 0 0 1 32 6c4 8 4 17 0 26z" /><path className="blue" d="M32 32c10-7 18-8 25-5a26 26 0 0 1-10 26c-3-9-8-16-15-21z" /><path className="yellow" d="M32 32c-2 10-8 18-15 21A26 26 0 0 1 7 38c8-5 17-7 25-6z" /></>,
  balloon: <><path d="M32 44c-5 6 6 10 0 18" /><path className="red" d="M32 41l5 6H27z" /><ellipse className="red" cx="32" cy="23" rx="16" ry="19" /><path className="shine" d="M23 20c1-5 3-7 6-8" /></>,
  bat: <><path className="purple" d="M32 46c-3-8-9-9-13-3-4-7-10-7-16-2 0-13 7-22 17-25 0 6 4 9 8 8l-1-8 4 4h2l4-4-1 8c4 1 8-2 8-8 10 3 17 12 17 25-6-5-12-5-16 2-4-6-10-5-13 3z" /><path className="shine" d="M29 29v1M35 29v1" /></>,
  bauble: <><path d="M32 13c-6-7 6-12 4-4" /><path className="yellow" d="M26 13h12v8H26z" /><circle className="red" cx="32" cy="39" r="20" /><path className="white" d="M12.500 36q19.500 9 39 0v7q-19.500 9-39 0z" /></>,
  bee: <><ellipse className="white" cx="27" cy="18" rx="9" ry="12" transform="rotate(-20 27 18)" /><ellipse className="white" cx="41" cy="19" rx="8" ry="11" transform="rotate(24 41 19)" /><ellipse className="yellow" cx="33" cy="39" rx="22" ry="15" /><path className="ink" d="M26 25.500h7v27h-7zM39 25.500l6 2v23l-6 2z" /><circle className="ink" cx="17" cy="36" r="2" /><path d="M14 28c-4-2-6-5-6-9" /></>,
  bird: <><path className="brown" d="M26 53l-2 8M34 53l2 8" /><path className="red" d="M22 12L30 3l5 11c5 3 7 8 7 13l16 24-20-3c-3 4-7 6-12 6-11 0-17-9-17-20 0-10 5-20 13-22z" /><path className="orange" d="M12 22L3 26l9 5z" /><path className="ink" d="M12 21c5-4 11-3 13 2 0 5-6 8-13 8z" /><path d="M26 34c1 8 7 11 14 10" /></>,
  boat: <><path className="white" d="M29 6v36H8C18 34 26 22 29 6z" /><path className="red" d="M35 13c10 7 17 17 19 29H35z" /><path d="M32 4v42" /><path className="blue" d="M5 46h54c-2 8-7 13-13 13H18C12 59 7 54 5 46z" /></>,
  book: <><path className="blue" d="M4 14h56v41H4z" /><path className="white" d="M32 16c-7-6-16-7-24-6v39c8-1 17 0 24 6 7-6 16-7 24-6V10c-8-1-17 0-24 6z" /><path d="M32 16v39M14 20c4 0 8 1 12 3M14 30c4 0 8 1 12 3M50 20c-4 0-8 1-12 3M50 30c-4 0-8 1-12 3" /></>,
  boot: <><path className="yellow" d="M20 6h22v32c0 4 3 5 8 6 7 1 10 5 10 11v3H20z" /><path className="orange" d="M18 5h26v9H18z" /><path className="orange" d="M18 53h42v6H18z" /></>,
  bunny: <><path className="white" d="M23 28C13 16 12 4 19 3c7 0 9 11 10 23M41 28C51 16 52 4 45 3c-7 0-9 11-10 23" /><path className="pinkline" d="M21 10c0 5 2 10 4 14M43 10c0 5-2 10-4 14" /><ellipse className="white" cx="32" cy="42" rx="20" ry="18" /><path className="ink" d="M24 36a2 3 0 1 0 .1 0zM40 36a2 3 0 1 0 .1 0z" /><path className="pink" d="M28.500 44h7L32 48z" /><path d="M32 48c0 4-5 5-7 2M32 48c0 4 5 5 7 2" /></>,
  burst: <><path className="redline" d="M32 24V5M32 40v19M24 32H5M40 32h19" /><path className="blueline" d="M26 26L14 14M38 38l12 12M38 26l12-12M26 38L14 50" /><circle className="yellow" cx="32" cy="32" r="4" /></>,
  butterfly: <><path className="purple" d="M32 30C27 13 13 7 6 12c-5 9 3 24 26 22 23 2 31-13 26-22-7-5-21 1-26 18z" /><path className="orange" d="M32 34c-13 0-20 6-19 14 3 9 15 8 19-10 4 18 16 19 19 10 1-8-6-14-19-14z" /><path className="ink" d="M30 24h4v28l-2 4-2-4z" /><path d="M32 24c-1-7-4-11-8-13M32 24c1-7 4-11 8-13" /></>,
  candy: <><path className="green" d="M20 32L5 21v22zM44 32l15-11v22z" /><circle className="orange" cx="32" cy="32" r="14" /><path d="M25 21c-5 8-3 17 3 24M34 18c-4 9-2 19 4 26" /></>,
  cane: <><path className="cane" d={cane} /><path className="cane inside" d={cane} /><path className="cane stripes" d={cane} /></>,
  chick: <><path className="orangeline" d="M25 53v7M37 53v7" /><path className="yellow" d="M28 8c9-2 17 4 17 14 0 2 0 4-1 6 6 0 11-2 14-5 3 18-8 31-26 31C17 54 8 46 8 36c0-7 3-11 7-14C14 14 20 9 28 8z" /><path className="orange" d="M14 20L4 25l10 4z" /><circle className="ink" cx="23" cy="20" r="2.500" /><path d="M27 36c3 7 12 8 17 2" /></>,
  clock: <><path className="red" d="M14 20A10 10 0 0 1 24 8zM50 20A10 10 0 0 0 40 8z" /><path d="M18 52l-6 8M46 52l6 8" /><circle className="yellow" cx="32" cy="35" r="23" /><circle className="white" cx="32" cy="35" r="17" /><path d="M32 35V22M32 35l-3-10" /></>,
  cloud: <path className="white" d="M17 49C2 49 1 30 15 29 15 12 38 9 43 23c13-3 20 8 17 17-2 6-7 9-13 9z" />,
  clover: <><path className="greenline" d="M32 34c0 10 2 17 7 25" /><path className="green" d="M32 32C20 30 15 20 20 14c5-5 10-3 12 2 2-5 7-7 12-2 5 6 0 16-12 18zM32 32c-6 10-16 13-21 7-4-6-1-11 5-12-5-4-4-3 0 0 6-3 12 0 16 5zM32 32c6 10 16 13 21 7 4-6 1-11-5-12-6-3-12 0-16 5z" /></>,
  cone: <><path className="orange" d="M17 30h30L32 61z" /><path d="M24 44l14-14M29 54l13-13M40 44L26 30" /><path className="pink" d="M13 31C9 15 20 6 32 6s23 9 19 25c-4 4-8 3-10 0-4 5-8 5-10 0-4 5-7 4-9 0-3 4-6 3-9 0z" /><circle className="red" cx="32" cy="6" r="4.500" /></>,
  corn: <><path className="yellow" d="M32 4c9 5 12 16 12 28 0 14-5 24-12 27-7-3-12-13-12-27C20 20 23 9 32 4z" /><path d="M32 6v30M22 20h20M20.500 30h23" /><path className="green" d="M32 61C16 60 9 45 12 26c10 7 18 17 20 35zM32 61c16-1 23-16 20-35-10 7-18 17-20 35z" /></>,
  daisy: <><path className="white" d="M32 26c-7-8-6-21 0-21s7 13 0 21zM32 38c-7 8-6 21 0 21s7-13 0-21zM26 32C18 25 5 26 5 32s13 7 21 0zM38 32c8-7 21-6 21 0s-13 7-21 0zM28 28C17 27 9 17 13 13s14 4 15 15zM36 28c11-1 19-11 15-15s-14 4-15 15zM28 36c-11 1-19 11-15 15s14-4 15-15zM36 36c11 1 19 11 15 15s-14-4-15-15z" /><circle className="yellow" cx="32" cy="32" r="8.500" /></>,
  drop: <path className="blue" d="M32 6c9 14 17 23 17 34a17 17 0 0 1-34 0C15 29 23 20 32 6z" />,
  egg: <><path className="pink" d="M32 4c12 0 21 19 21 33 0 13-8 23-21 23s-21-10-21-23C11 23 20 4 32 4z" /><path className="yellow" d="M12 30l7 6 6-6 7 6 7-6 6 6 7-6 1 11-7 6-7-6-7 6-7-6-6 6-8-6z" /></>,
  flag: <><path className="white" d="M12 9h46v31H12z" /><path className="red plain" d="M12 9h46v4.400H12zM12 17.900h46v4.400H12zM12 26.700h46v4.400H12zM12 35.600h46V40H12z" /><path className="blue plain" d="M12 9h21v17H12z" /><path d="M12 9h46v31H12zM12 5v55" /></>,
  ghost: <><path className="white" d="M13 57V28C13 14 21 6 32 6s19 8 19 22v29l-6-6-7 6-6-6-6 6-7-6z" /><path className="ink" d="M25 23a2.500 4 0 1 0 .1 0zM39 23a2.500 4 0 1 0 .1 0zM32 34a4 5 0 1 0 .1 0z" /></>,
  gift: <><path className="red" d="M10 29h44v30H10z" /><path className="yellow" d="M28 29h8v30h-8zM32 18C24 2 10 8 18 18zM32 18C40 2 54 8 46 18z" /><path className="red" d="M6 18h52v11H6z" /><path className="yellow" d="M28 18h8v11h-8z" /></>,
  hat: <><path className="green" d="M17 12h30l3 34H14z" /><path className="ink" d="M15 35h34l1 11H14z" /><path className="yellow" d="M26 34h12v13H26z" /><path className="green" d="M5 46h54v9H5z" /></>,
  heart: <path className="red" d="M32 57C17 47 6 36 6 23 6 10 24 5 32 18 40 5 58 10 58 23c0 13-11 24-26 34z" />,
  ice: <><path className="yellow" d="M28 44h8v16h-8z" /><path className="white" d="M17 21h30v13H17z" /><path className="red" d="M17 21v-2a15 15 0 0 1 30 0v2z" /><path className="blue" d="M17 34h30v7q0 4-4 4H21q-4 0-4-4z" /></>,
  jack: <>{pumpkin}<path className="ink" d="M17 34l9-6v9zM47 34l-9-6v9zM15 44c10 5 24 5 34 0-3 9-10 12-17 12s-14-3-17-12z" /></>,
  kite: <><path d="M32 46c-9 3-2 8-9 9s-9 1-10 6" /><path className="orange" d="M34 3L54 22 32 46z" /><path className="blue" d="M34 3L14 20l18 26z" /><path className="yellow" d="M34 3l-1 20-19-3zM33 23l-1 23 22-24z" /></>,
  ladybug: <><path className="ink" d="M20 20a12 12 0 0 1 24 0z" /><path d="M25 10l-5-6M39 10l5-6" /><ellipse className="red" cx="32" cy="38" rx="23" ry="21" /><path d="M32 18v41" /><path className="ink" d="M20 28a4 4 0 1 0 .1 0zM44 28a4 4 0 1 0 .1 0zM22 42a4 4 0 1 0 .1 0zM42 42a4 4 0 1 0 .1 0z" /></>,
  leaf: <><path className="yellow" d="M11 53C6 28 23 8 54 9c4 29-16 48-43 44z" /><path d="M5 59L42 21M24 40V27M24 40h14M33 30v-9M33 30h10" /></>,
  letter: <><path className="white" d="M5 14h54v38H5z" /><path d="M5 52l21-20M59 52L38 32" /><path className="pink" d="M5 14h54L32 38z" /><path className="red" d="M32 43c-6-4-9-7-9-11 0-5 7-6 9-2 2-4 9-3 9 2 0 4-3 7-9 11z" /></>,
  maple: <><path className="red" d="M32 4l5 11 8-4-2 14 13-4-4 9 7 4-16 11 1 5-11-2v12h-2V48l-11 2 1-5L5 34l7-4-4-9 13 4-2-14 8 4z" /><path d="M32 48V19M32 41l13-11M32 41L19 30" /></>,
  melon: <><path className="green" d="M3 22h58a29 29 0 0 1-58 0z" /><path className="white" d="M8 22h48a24 24 0 0 1-48 0z" /><path className="red" d="M11 22h42a21 21 0 0 1-42 0z" /><path className="ink" d="M22 28l2 4-3-1zM32 32l2 4h-3zM42 28l0 4-3 0z" /></>,
  mitten: <><path className="red" d="M17 47V22c0-10 5-16 13-16s13 6 13 16v7c2-6 8-9 12-5 3 4-2 8-6 13-3 4-6 6-6 10z" /><path className="white" d="M14 46h32v13H14z" /><path d="M22 48v9M30 48v9M38 48v9" /></>,
  moon: <path className="yellow" d="M41 6a27 27 0 1 0 17 40A22 22 0 0 1 41 6z" />,
  mug: <><path d="M20 17c-4-5 4-6 0-12M32 17c-4-5 4-6 0-12" /><path className="none" d="M44 30c18-4 18 20 0 18" /><path className="blue" d="M8 23h37v26c0 6-4 10-10 10H18C12 59 8 55 8 49z" /><path className="white" d="M8 33h37v9H8z" /></>,
  mushroom: <><path className="white" d="M24 34h16l3 20c0 6-22 6-22 0z" /><path className="red" d="M5 36C5 18 17 7 32 7s27 11 27 29c-14 5-40 5-54 0z" /><path className="white plain" d="M24 15a5 5 0 1 0 .1 0zM44 18a4 4 0 1 0 .1 0zM15 28a3 3 0 1 0 .1 0zM34 27a4 4 0 1 0 .1 0z" /></>,
  party: <><path className="blue" d="M32 12l18 44c-9 5-27 5-36 0z" /><path className="yellow" d="M25 29l19 13 3 7-26-11zM17 49l19 9-14 0-8-2z" /><circle className="red" cx="32" cy="10" r="6" /></>,
  pencil: <g transform="rotate(38 32 32)"><path className="yellow" d="M24 14h16v32H24z" /><path className="pink" d="M24 4h16v10H24z" /><path className="white" d="M24 46h16l-8 15z" /><path className="ink" d="M29 55.500h6L32 61z" /><path d="M29.500 14v32M34.500 14v32" /></g>,
  pie: <><path className="orange" d="M8 33C8 18 18 12 32 12s24 6 24 21z" /><path d="M23 19l3 7M32 17v8M41 19l-3 7" /><path className="brown" d="M11 35h42l-5 17H16z" /><path className="yellow" d="M4 33c0-5 6-5 7-1 1-5 8-5 9 0 1-5 8-5 9 0 1-5 8-5 9 0 1-5 8-5 9 0 1-5 8-5 9 0 5-2 6 6 1 6H7c-2 0-3-2-3-5z" /></>,
  pine: <><path className="brown" d="M27 52h10v9H27z" /><path className="green" d="M32 4l22 49H10z" /><path className="white" d="M32 4l8 18c-3 3-5-1-8 1s-5 1-8-1zM18 35c5-3 7 3 11 0s8 4 11 1 4-1 6-1l3 7c-4-2-5 3-9 1s-7 4-11 1-9 3-14-1z" /></>,
  pot: <><path className="yellow" d="M12 27a7 7 0 0 1 12-6 8 8 0 0 1 15-2 7 7 0 0 1 13 8z" /><path className="ink" d="M9 32c-7 15 1 28 23 28s30-13 23-28z" /><path className="ink" d="M6 26h52v7H6z" /><path className="shine" d="M16 40c-1 5 0 8 3 11" /></>,
  pumpkin,
  rainbow: <><path className="rain" d="M10 46a22 22 0 0 1 44 0" /><path className="rain redline" d="M7 46a25 25 0 0 1 50 0" /><path className="rain yellowline" d="M13 46a19 19 0 0 1 38 0" /><path className="rain blueline" d="M19 46a13 13 0 0 1 26 0" /><path className="white" d="M8 54c-9 0-7-12 1-11 3-6 12-4 12 2 6 0 6 9 0 9zM43 54c-6 0-6-9 0-9 0-6 9-8 12-2 8-1 10 11 1 11z" /></>,
  shell: <><path className="yellow" d="M23 49h18l4 9H19z" /><path className="pink" d="M32 52C17 49 4 36 6 24c2-6 8-6 10-3 1-9 9-11 12-6 1-6 7-6 8 0 3-5 11-3 12 6 2-3 8-3 10 3 2 12-11 25-26 28z" /><path d="M32 50V18M30 50L17 24M34 50l13-26" /></>,
  snowflake: <path className="blueline" d="M32 5v54M8.600 18.500l46.800 27M8.600 45.500l46.800-27M25 9l7 7 7-7M25 55l7-7 7 7M8 28l9.500-2.500L15 16M49 48l-2.500-9.500L56 36M15 48l2.500-9.500L8 36M56 28l-9.500-2.500L49 16" />,
  snowman: <><path d="M17 38L5 29M47 38l12-9" /><circle className="white" cx="32" cy="46" r="16" /><circle className="white" cx="32" cy="24" r="11" /><path className="red" d="M21 31c7 4 15 4 22 0l2 5c-8 5-18 5-26 0zM38 36l7 1-1 11-6-1z" /><path className="ink" d="M22 14h20v-3H22zM25 2h14v10H25zM28 20a1.600 2 0 1 0 .1 0zM36 20a1.600 2 0 1 0 .1 0zM32 43a2 2 0 1 0 .1 0zM32 51a2 2 0 1 0 .1 0z" /><path className="orange" d="M31 25l12 3-12 1z" /></>,
  star: <path className="yellow" d="M32 6l8 17 19 2-14 13 4 19-17-10-17 10 4-19L5 25l19-2z" />,
  strawberry: <><path className="red" d="M32 60C18 54 7 38 9 25c3-9 14-9 23-6 9-3 20-3 23 6 2 13-9 29-23 35z" /><path className="green" d="M32 24c-5 5-9 3-11 0-4 1-7-1-8-5 6 0 9-3 13-4l6 1 6-1c4 1 7 4 13 4-1 4-4 6-8 5-2 3-6 5-11 0z" /><path d="M32 16c0-5 1-8 4-11" /><path className="shine" d="M20 33v1M28 40v1M36 33v1M44 34v1M35 49v1M23 45v1" /></>,
  sun: <><path className="yellowline" d="M32 4v8M32 52v8M4 32h8M52 32h8M12 12l6 6M46 46l6 6M12 52l6-6M46 18l6-6" /><circle className="yellow" cx="32" cy="32" r="14" /></>,
  sunflower: <><path className="yellow" d="M32 3l6 9 9-5 1 10 10 0-4 9 7 6-7 6 4 9-10 0-1 10-9-5-6 9-6-9-9 5-1-10-10 0 4-9-7-6 7-6-4-9 10 0 1-10 9 5z" /><circle className="brown" cx="32" cy="32" r="12" /><path d="M27 25l12 12M25 32l7 7M32 25l7 7M37 25L25 37" /></>,
  tree: <><path className="brown" d="M27 54h10v8H27z" /><path className="green" d="M32 9l13 17h-6l12 15h-7l12 14H8l12-14h-7l12-15h-6z" /><path className="yellow" d="M32 2l2 5 5 .5-4 3.500 1 5-4-3-4 3 1-5-4-3.500 5-.5z" /><circle className="red" cx="28" cy="33" r="3" /><circle className="yellow" cx="37" cy="38" r="3" /><circle className="red" cx="24" cy="48" r="3" /><circle className="white" cx="40" cy="49" r="3" /></>,
  tulip: <><path className="greenline" d="M32 34v26" /><path className="green" d="M32 60C19 58 13 49 13 38c10 3 18 10 19 22zM32 60c13-2 19-11 19-22-10 3-18 10-19 22z" /><path className="pink" d="M18 9l8 7 6-11 6 11 8-7c4 16-2 28-14 28S14 25 18 9z" /></>,
  turkey: <><path className="red" d="M32 42C14 45 3 36 5 27c5-4 10-2 13 1C9 19 12 9 19 8c6 1 8 6 9 11-2-9 0-15 4-15s6 6 4 15c1-5 3-10 9-11 7 1 10 11 1 20 3-3 8-5 13-1 2 9-9 18-27 15z" /><path className="orange" d="M32 44c-10 0-17-4-16-9 4-2 8 0 9 2-3-7-1-12 3-12 3 0 4 3 4 6 0-3 1-6 4-6 4 0 6 5 3 12 1-2 5-4 9-2 1 5-6 9-16 9z" /><path className="orangeline" d="M27 55v5M37 55v5" /><path className="brown" d="M32 21c6 0 8 5 7 10 7 4 9 10 7 16-2 6-8 9-14 9s-12-3-14-9c-2-6 0-12 7-16-1-5 1-10 7-10z" /><path className="yellow" d="M29 32h6l-3 6z" /><path className="ink" d="M29 26a1.500 1.500 0 1 0 .1 0zM35 26a1.500 1.500 0 1 0 .1 0z" /></>,
  umbrella: <><path d="M32 4v5M32 32v20c0 9-12 9-12 1" /><path className="blue" d="M4 33C5 18 17 8 32 8s27 10 28 25c-5-5-10-5-14 0-4-5-10-5-14 0-4-5-10-5-14 0-4-5-9-5-14 0z" /><path className="yellow" d="M32 8c-8 5-13 14-14 25 4-5 10-5 14 0 4-5 10-5 14 0-1-11-6-20-14-25z" /></>,
} satisfies Record<string, ReactNode>;

/** The turn of a drawing in degrees, and its size. Without them it stands straight at 0.9. */
type Item = keyof typeof DRAWINGS | [keyof typeof DRAWINGS, turn: number, size: number];

/** They stand in this order, as many as there is room for. The rail starts with the third. */
const ROWS: Record<Season, Item[]> = {
  january: [['snowman', 0, 1.1], ['snowflake', 0, 0.75], ['mitten', -8, 0.9], ['pine', 0, 1.1], ['snowflake', 15, 0.6], 'mug'],
  february: [['bird', 0, 0.95], ['snowflake', 0, 0.7], 'mug', ['pine', 0, 1.05], ['mitten', 10, 0.8], ['snowflake', 15, 0.6]],
  march: [['kite', 8, 1.05], ['cloud', 0, 0.8], ['tulip', -5, 0.95], ['umbrella', 8, 0.95], ['drop', 0, 0.5], ['boot', 0, 0.85]],
  april: [['umbrella', -8, 1.05], ['drop', 0, 0.5], ['boot', 0, 0.9], ['tulip', 5, 1], ['cloud', 0, 0.8], ['rainbow', 0, 1]],
  may: [['tulip', -5, 1.05], ['bee', -8, 0.75], ['daisy', 0, 0.9], ['butterfly', 10, 0.85], ['ladybug', 20, 0.65], ['tulip', 6, 0.9]],
  june: [['sun', 0, 1.05], ['strawberry', -8, 0.85], ['butterfly', -10, 0.85], ['daisy', 0, 0.9], ['bee', 8, 0.7], ['cone', 5, 0.95]],
  july: [['sun', 0, 1.05], ['melon', -8, 0.9], ['ice', 8, 0.95], ['boat', 0, 1], ['shell', 8, 0.7], ['ball', 0, 0.8]],
  august: [['boat', 0, 1.05], ['ball', 0, 0.75], ['sunflower', 0, 0.95], ['cone', 6, 0.95], ['shell', -10, 0.75], ['sun', 0, 0.95]],
  september: [['apple', 0, 0.95], ['pencil', 0, 0.9], ['book', 0, 0.95], ['sunflower', 0, 0.95], ['leaf', 12, 0.75], ['apple', 8, 0.75]],
  october: [['maple', -14, 1], ['acorn', 8, 0.72], ['pumpkin', 0, 1.05], ['leaf', 12, 0.8], ['maple', 24, 0.74], ['acorn', -12, 0.8]],
  november: [['acorn', -8, 0.85], ['leaf', 10, 0.95], ['mushroom', 0, 0.95], ['maple', 14, 0.85], ['corn', 8, 0.95], ['pumpkin', 0, 0.9]],
  december: [['pine', 0, 1.1], ['snowflake', 0, 0.75], 'mug', ['snowman', 0, 1.1], ['star', -8, 0.65], ['mitten', 8, 0.85]],
  newyear: [['party', 8, 1], ['burst', 0, 0.9], ['clock', 0, 0.95], ['balloon', 6, 1], ['star', -10, 0.65], ['burst', 20, 0.7]],
  valentine: [['heart', -8, 0.95], ['letter', 6, 0.9], ['heart', 12, 0.6], ['tulip', 0, 1], ['balloon', 6, 1], ['heart', -10, 0.75]],
  patrick: [['clover', -6, 1], ['hat', 6, 0.95], ['pot', 0, 0.95], ['rainbow', 0, 1], ['clover', 14, 0.7], ['star', 0, 0.6]],
  easter: [['bunny', 0, 1.05], ['egg', -10, 0.8], ['chick', 0, 0.9], ['tulip', 0, 1], ['egg', 12, 0.7], ['daisy', 0, 0.8]],
  independence: [['flag', 0, 1], ['burst', 0, 0.9], ['ice', 8, 0.95], ['star', -10, 0.66], ['melon', -8, 0.9], ['burst', 20, 0.7]],
  halloween: [['jack', 0, 1.05], ['bat', -8, 0.9], ['ghost', 4, 0.95], ['candy', -18, 0.7], ['moon', 0, 0.85], ['bat', 10, 0.7]],
  thanksgiving: [['turkey', 0, 1.1], ['pie', 0, 0.95], ['corn', 8, 0.95], ['pumpkin', 0, 1], ['leaf', 12, 0.75], ['acorn', -10, 0.75]],
  christmas: [['tree', 0, 1.15], ['gift', 0, 0.8], ['cane', 8, 0.85], ['star', -8, 0.72], ['tree', 0, 0.9], ['bauble', 6, 0.8]],
};

/** Only decoration: a screen reader does not say it, and a touch goes through it. */
export function SeasonArt({ season, place }: { season: Season | null; place: 'title' | 'rail' }) {
  if (!season) return null;
  const row = ROWS[season];
  const first = place === 'rail' ? 2 : 0;
  return (
    <div className={`season season-${place}`} aria-hidden="true">
      <div>
        {[...row.slice(first), ...row.slice(0, first)].map((item, i) => {
          const [name, turn, size] = typeof item === 'string' ? [item, 0, 0.9] : item;
          return <svg key={i} className="art" viewBox="0 0 64 64" style={{ '--size': size, rotate: `${turn}deg` } as CSSProperties}>{DRAWINGS[name]}</svg>;
        })}
      </div>
    </div>
  );
}
