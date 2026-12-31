import { heroLanded } from './heroLanded';

/**
 * The top of the page is drawn first; the sections below it (.later in index.css) only keep their place free.
 * They are drawn one by one in quiet moments after the landing, or at once when the visitor comes near or uses a menu link.
 */
export function drawLowerPart() {
  const page = document.documentElement;
  if (!page.classList.contains('top-first')) return;
  const waiting = [...document.querySelectorAll<HTMLElement>('.later')];
  const near = new IntersectionObserver((seen) => seen.forEach((e) => e.isIntersecting && draw(e.target as HTMLElement)), { rootMargin: '1500px' });
  const draw = (el: HTMLElement) => {
    const i = waiting.indexOf(el);
    if (i < 0) return;
    waiting.splice(i, 1);
    near.unobserve(el);
    el.dataset.drawn = '';
    if (!waiting.length) finish();
  };
  const all = () => {
    page.classList.remove('top-first');
    waiting.length = 0;
    finish();
  };
  const link = (e: Event) => {
    if ((e.target as Element | null)?.closest?.('a[href^="#"]')) all(); // real heights first, so the page stops at the right place
  };
  const finish = () => {
    near.disconnect();
    removeEventListener('click', link, true);
  };
  waiting.forEach((el) => near.observe(el));
  addEventListener('click', link, true);
  const quiet = (f: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(f, { timeout: 1500 }) : setTimeout(f, 200));
  const next = () => {
    if (!waiting.length) return;
    draw(waiting[0]);
    quiet(next);
  };
  void heroLanded.then(() => quiet(next));
}
