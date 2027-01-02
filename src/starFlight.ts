/** The moment when a child earns stars: a star flies from the tapped check to the child's medal or number, and a bonus gives a short burst around it.
 * It only answers a touch on this device, and ends in under a second: nothing moves by itself on the wall. The stars are not part of React,
 * because they live for a moment above all other parts. `.flying-star` in `src/styles.css` has the shape. */
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** The next empty star of today on the child's medal, or the number in Tasks, or a small medal next to the title. */
const numberOf = (child: string) => {
  const of = `[data-stars="${CSS.escape(child)}"]`;
  return (document.querySelector(`.star-cards ${of} .today i:not(.got)`) ?? document.querySelector(`.list ${of} .star`) ?? document.querySelector(`${of} .star`))?.getBoundingClientRect();
};

function star(x: number, y: number, frames: Keyframe[], ms: number) {
  const el = document.createElement('i');
  el.className = 'flying-star';
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  document.body.append(el);
  el.animate(frames, { duration: ms, easing: 'ease-in-out', fill: 'forwards' });
  setTimeout(() => el.remove(), ms);
}
const at = (x: number, y: number, scale: number) => `translate(calc(-50% + ${x}px), calc(-50% + ${y}px)) scale(${scale})`;

export function flyStar(from: Element | null, child: string) {
  const to = numberOf(child);
  const start = from?.getBoundingClientRect();
  if (!to || !start || still()) return;
  const x = to.left + to.width / 2 - (start.left + start.width / 2);
  const y = to.top + to.height / 2 - (start.top + start.height / 2);
  // It goes up first, like a thing that is thrown.
  star(start.left + start.width / 2, start.top + start.height / 2,
    [{ transform: at(0, 0, 0.5), opacity: 0 }, { transform: at(x / 2, y / 2 - 60, 1.7), opacity: 1 }, { transform: at(x, y, 0.8), opacity: 1 }], 650);
}

export function burst(child: string) {
  const to = numberOf(child);
  if (!to || still()) return;
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * 2 * Math.PI;
    star(to.left + to.width / 2, to.top + to.height / 2,
      [{ transform: at(0, 0, 0.4), opacity: 1 }, { transform: at(Math.cos(angle) * 90, Math.sin(angle) * 90, 1), opacity: 0 }], 800);
  }
}
