type NetInfo = { saveData?: boolean; effectiveType?: string; downlink?: number };
const net = () => (navigator as Navigator & { connection?: NetInfo }).connection;

/** Data saver on, or a 2G-like connection: pictures only, no films and no live robots. */
export const verySlow = () => !!net()?.saveData || /2g$/.test(net()?.effectiveType ?? '');
/** 3G-like connection or a weak device: small films with fewer pictures, no live robots. Unknown (Safari, Firefox) counts as normal. */
export const modest = () => verySlow() || net()?.effectiveType === '3g' || ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8) <= 2;
export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
