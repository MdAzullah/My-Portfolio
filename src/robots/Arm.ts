import { clamp, createStage, damp, whileVisible, type Pose } from './scene';

const TILT = 0.16; // camera looks slightly down
const LINK = 3; // upper arm and forearm, units
const SHOULDER = 1.45; // height of the shoulder above the floor
const TIP = 1.12; // wrist to finger tips: the box is held a little above the tips
export type Point = { x: number; y: number };
export type ArmJob = {
  from: Point; // top centre of the box to pick, in canvas pixels
  to: Point; // top centre of the place to put it
  onGrab: () => void;
  onMove: (p: Point) => void; // top centre of the held box
  onDrop: () => void;
};
export type ArmHandle = { run: (job: ArmJob) => void; dispose: () => void };

const smooth = (t: number) => t * t * t * (t * (t * 6 - 15) + 10); // no jerk at either end

/** Robot arm drawn over the whole skills area. `base` gives the floor point it stands on, in canvas pixels. */
export async function createArm(cv: HTMLCanvasElement, base: () => Point, signal: AbortSignal): Promise<ArmHandle> {
  const s = await createStage(cv, 'arm', [0, 10 * Math.sin(TILT), 10 * Math.cos(TILT)], signal);
  const rest = { r: 2.1, y: 3.2 }; // waits just above the panel's slot; the height is set in the layout step
  let w = 0;
  let h = 0;
  let scale = 1;
  let b = base();
  const size = () => {
    w = cv.clientWidth;
    h = cv.clientHeight;
    b = base();
    // big enough to reach the far corner of the button grid
    scale = Math.max(56, (Math.hypot(b.x - 90, b.y) + 20) / (2 * LINK + 0.35));
    s.fit(w, h, scale);
    rest.y = b.y / scale / Math.cos(TILT) - 0.5; // as high as the picture allows, wrist included
  };
  size();
  const ro = new ResizeObserver(size);
  ro.observe(cv);

  // The hand is steered in arm coordinates: r sideways (negative: towards the buttons), y above the floor.
  const toArm = (p: Point) => ({ r: (p.x - b.x) / scale, y: (b.y - p.y) / scale / Math.cos(TILT) + TIP - 0.16 });
  const pos = { yaw: 0, reach: rest.r, y: rest.y, grip: 0.3 };
  /** Joint values for the current hand position, and where that puts the top of a held box on screen. */
  const solve = (): { pose: Pose; held: Point } => {
    const y = pos.y - SHOULDER;
    const d = clamp(Math.hypot(pos.reach, y), 0.6, 2 * LINK - 0.02);
    const lean = Math.atan2(pos.reach, y);
    const bend = Math.acos(clamp(d / (2 * LINK), -1, 1));
    // rotation about -Z leans the links outwards; the elbow stays on top
    const pose: Pose = {
      'rig.px': (b.x - w / 2) / scale, 'rig.py': (h / 2 - b.y) / scale / Math.cos(TILT),
      'turret.ry': pos.yaw, 'upper.rz': -(lean - bend), 'fore.rz': -2 * bend,
      'hand.rz': lean + bend, // cancels both links, so the hand always points straight down
      'hand.ry': -pos.yaw, // fingers always face the viewer
      'fingerA.rx': -pos.grip, 'fingerB.rx': -pos.grip, 'thumb.rx': pos.grip,
    };
    const out = d * Math.sin(lean); // sideways from the turret axis; turning the turret brings part of it towards the viewer
    const up = SHOULDER + d * Math.cos(lean) - TIP + 0.16;
    return { pose, held: { x: b.x + out * Math.cos(pos.yaw) * scale, y: b.y - (up * Math.cos(TILT) + out * Math.sin(pos.yaw) * Math.sin(TILT)) * scale } };
  };

  type Step = { yaw?: number; reach?: number; y?: number; grip?: number; s: number; done?: () => void };
  let plan: Step[] = [];
  let start = { ...pos };
  let t = 0;
  let job: ArmJob | null = null;
  let holding = false;
  const finish = () => {
    if (!job) return;
    const j = job;
    job = null;
    holding = false;
    j.onDrop();
  };
  /** The turret turns through the side that faces the viewer: 0 is right, -PI is left. */
  const aim = (r: number) => ({ yaw: r < 0 ? -Math.PI : 0, reach: Math.max(Math.abs(r), 0.55) });
  const run = (j: ArmJob) => {
    finish(); // a new choice while busy: complete the old one at once
    job = j;
    const A = toArm(j.from);
    const B = toArm(j.to);
    const up = Math.min(Math.max(A.y, B.y, 3) + 0.55, rest.y + 0.05); // never past the top of the picture
    const near = Math.min(up, SHOULDER + Math.sqrt(Math.max(0.2, (2 * LINK - 0.1) ** 2 - A.r ** 2)));
    plan = [
      { ...aim(A.r), y: near, grip: 0.5, s: 0.75 },
      { y: A.y, s: 0.32 },
      { grip: 0.05, s: 0.16, done: () => { holding = true; j.onGrab(); } },
      { y: near, s: 0.28 },
      { ...aim(B.r), y: up, s: 0.85 },
      { y: B.y, s: 0.34 },
      { grip: 0.5, s: 0.16, done: finish },
      { y: up, s: 0.3 },
      { ...aim(rest.r), y: rest.y, grip: 0.3, s: 0.7 },
    ];
    start = { ...pos };
    t = 0;
  };
  const stop = whileVisible(cv, (dt, now) => {
    const st = plan[0];
    if (st) {
      t = Math.min(1, t + dt / st.s);
      const k = smooth(t);
      for (const key of ['yaw', 'reach', 'y', 'grip'] as const) if (st[key] !== undefined) pos[key] = start[key] + (st[key]! - start[key]) * k;
      if (t === 1) {
        plan.shift();
        start = { ...pos };
        t = 0;
        st.done?.();
      }
    } else {
      pos.y = damp(pos.y, rest.y + Math.sin(now * 1.1) * 0.05, 3, dt);
    }
    const { pose, held } = solve();
    // the box moves once the hand has been drawn there, so the two stay together
    s.draw(pose, () => {
      if (holding && job) job.onMove(held);
    });
  });
  s.draw(solve().pose, () => (cv.style.opacity = '1'));
  return {
    run,
    dispose() {
      finish();
      stop();
      ro.disconnect();
      s.dispose();
    },
  };
}
