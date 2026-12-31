let done: () => void = () => {};
/** Settles when the hero drone has landed. The live 3D robots wait for it: starting them blocks the page for a moment, which would freeze the flight. */
export const heroLanded = new Promise<void>((r) => (done = r));
export const markLanded = () => done();
if (typeof window !== 'undefined') setTimeout(markLanded, 15000); // never wait for ever, e.g. when pictures fail to load
