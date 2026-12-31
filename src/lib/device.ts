type NetInfo = { saveData?: boolean; effectiveType?: string; downlink?: number };
const node = typeof window === 'undefined'; // while the page is prepared in Node: a normal device
const net = () => node ? undefined : (navigator as Navigator & { connection?: NetInfo }).connection;

/** Data saver on, or a 2G-like connection: pictures only, no films and no live robots. */
export const verySlow = () => !!net()?.saveData || /2g$/.test(net()?.effectiveType ?? '');
/**
 * Data saver, 2G or a weak device: small films with fewer pictures, no live robots. Unknown (Safari, Firefox) counts as normal.
 * '3g' and `downlink` are not used: browsers report them by mistake on fast connections, which hid the robots and lowered the drone's quality.
 */
export const modest = () => !node && (verySlow() || ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8) <= 2);
export const reducedMotion = () => !node && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Drone pictures: the small set only where it is as sharp as the big one (small screen with few pixels) or on a weak device. Same rule in index.html. */
export const smallPictures = () => !node && (modest() || ((window.innerWidth < 768 || window.innerHeight < 500) && window.devicePixelRatio < 1.8));
