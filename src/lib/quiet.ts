/**
 * Heavy one-off work (3D set-up, shader compiles, large script start-up) waits for a quiet moment:
 * no scrolling for a short while, then an idle slot of the browser, checked again right before it runs.
 * A freeze while the visitor is reading goes unnoticed; the same freeze during a scroll is a visible jerk.
 */
let lastActivity = 0;
const touch = () => (lastActivity = performance.now());
for (const type of ['scroll', 'wheel', 'touchmove', 'keydown'] as const) addEventListener(type, touch, { passive: true, capture: true });

const idle = (f: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(f, { timeout: 1000 }) : setTimeout(f, 50));

export function quietMoment(calm = 450): Promise<void> {
  const asked = performance.now(); // stillness before the request does not count: the visitor may be about to scroll
  return new Promise((done) => {
    const still = () => performance.now() - Math.max(lastActivity, asked);
    const check = () => {
      const wait = calm - still();
      if (wait > 0) setTimeout(check, wait);
      else idle(() => (still() >= calm ? done() : check())); // scrolling resumed meanwhile: wait again
    };
    check();
  });
}

let queue: Promise<unknown> = Promise.resolve();
/** Runs heavy jobs one after another, each at its own quiet moment. */
export function inTurn<T>(job: () => Promise<T>): Promise<T> {
  const run = queue.then(() => quietMoment()).then(job);
  queue = run.catch(() => {});
  return run;
}
