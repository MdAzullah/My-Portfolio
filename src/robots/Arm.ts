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
  /** Top centre of the held box. May scroll the page; returns the part of a pixel the page could not follow, so everything else can make up for it. */
  onMove: (p: Point) => number;
  onDrop: () => void;
};
/**
 * Where the arm stands, in pixels of the canvas's parent. With `lift` it rides on a carriage up and down beside the buttons (phones and tablets):
 * `far` is the middle of the furthest box, `rest` the height where the carriage waits, `onLift` gets the carriage's floor height.
 */
export type ArmBase = Point & { lift?: { far: number; rest: number; onLift: (y: number) => void } };
export type ArmHandle = { run: (job: ArmJob) => void; dispose: () => void };

const smooth = (t: number) => t * t * t * (t * (t * 6 - 15) + 10); // no jerk at either end

/** Robot arm drawn over the whole skills area. `base` gives the floor point it stands on, in canvas pixels. */
export async function createArm(cv: HTMLCanvasElement, base: () => ArmBase, signal: AbortSignal): Promise<ArmHandle> {
  const s = await createStage(cv, 'arm', [0, 10 * Math.sin(TILT), 10 * Math.cos(TILT)], signal);
  const RIDE = 2.7; // on the lift: height of the hand above the carriage
  const rest = { r: 2.1, y: 3.2, lift: 0 }; // waits just above the panel's slot; the height is set in the layout step
  let w = 0;
  let h = 0;
  let scale = 1;
  let b = base();
  // On the lift the canvas is only as big as the arm and rides along as a whole: it moves in the same step as the platform,
  // the box and the page. Drawing the ride inside the canvas instead makes the arm tremble, because it is drawn in another thread.
  const ABOVE = 5.5; // canvas above and below the arm's floor, in units
  const BELOW = 0.5;
  const size = () => {
    b = base();
    if (b.lift) {
      scale = (b.x - b.lift.far) / 5.4;
      cv.style.height = `${Math.round((ABOVE + BELOW) * scale)}px`;
      w = cv.clientWidth;
      h = cv.clientHeight;
      rest.r = -3.4;
      rest.lift = (b.y - b.lift.rest) / scale / Math.cos(TILT);
      rest.y = rest.lift + RIDE + 0.7;
      s.fit(w, h, scale);
      return;
    }
    cv.style.height = cv.style.transform = '';
    w = cv.clientWidth;
    h = cv.clientHeight;
    rest.r = 2.1;
    rest.lift = 0;
    // big enough to reach the far corner of the button grid
    scale = Math.max(56, (Math.hypot(b.x - 90, b.y) + 20) / (2 * LINK + 0.35));
    s.fit(w, h, scale);
    rest.y = b.y / scale / Math.cos(TILT) - 0.5; // as high as the picture allows, wrist included
  };
  size();
  const ro = new ResizeObserver(() => {
    size();
    if (!plan.length) Object.assign(pos, aim(rest.r), { y: rest.y, lift: rest.lift });
  });
  ro.observe(cv.parentElement!);

  // The hand is steered in arm coordinates: r sideways (negative: towards the buttons), y above the floor.
  const toArm = (p: Point) => ({ r: (p.x - b.x) / scale, y: (b.y - p.y) / scale / Math.cos(TILT) + TIP - 0.16 });
  /** The turret turns through the side that faces the viewer: 0 is right, -PI is left. */
  const aim = (r: number) => ({ yaw: r < 0 ? -Math.PI : 0, reach: Math.max(Math.abs(r), 0.55) });
  const pos = { ...aim(rest.r), y: rest.y, grip: 0.3, lift: rest.lift };
  /** Joint values for the current hand position, and where that puts the top of a held box (y: from the arm's floor). */
  const solve = (): { pose: Pose; held: Point } => {
    const y = pos.y - pos.lift - SHOULDER;
    const d = clamp(Math.hypot(pos.reach, y), 0.6, 2 * LINK - 0.02);
    const lean = Math.atan2(pos.reach, y);
    const bend = Math.acos(clamp(d / (2 * LINK), -1, 1));
    // rotation about -Z leans the links outwards; the elbow stays on top
    const pose: Pose = {
      'rig.px': (b.x - w / 2) / scale, 'rig.py': (b.lift ? BELOW * scale - h / 2 : h / 2 - b.y) / scale / Math.cos(TILT),
      'shadow.py': b.lift ? -999 : 0, // no floor under the carriage
      'turret.ry': pos.yaw, 'upper.rz': -(lean - bend), 'fore.rz': -2 * bend,
      'hand.rz': lean + bend, // cancels both links, so the hand always points straight down
      'hand.ry': -pos.yaw, // fingers always face the viewer
      'fingerA.rx': -pos.grip, 'fingerB.rx': -pos.grip, 'thumb.rx': pos.grip,
    };
    const out = d * Math.sin(lean); // sideways from the turret axis; turning the turret brings part of it towards the viewer
    const up = SHOULDER + d * Math.cos(lean) - TIP + 0.16;
    return { pose, held: { x: b.x + out * Math.cos(pos.yaw) * scale, y: -(up * Math.cos(TILT) + out * Math.sin(pos.yaw) * Math.sin(TILT)) * scale } };
  };

  type Step = { yaw?: number; reach?: number; y?: number; grip?: number; lift?: number; s: number; done?: () => void };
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
  const run = (j: ArmJob) => {
    finish(); // a new choice while busy: complete the old one at once
    job = j;
    const A = toArm(j.from);
    const B = toArm(j.to);
    if (b.lift) {
      const over = 0.75;
      const at = (p: { r: number; y: number }) => ({ ...aim(p.r), y: p.y + over, lift: p.y - RIDE });
      const ride = (from: number, to: number) => 0.5 + Math.min(0.9, Math.abs(from - to) * 0.07); // longer way, more time
      plan = [
        { ...at(A), grip: 0.5, s: ride(pos.lift, A.y - RIDE) },
        { y: A.y, s: 0.28 },
        { grip: 0.05, s: 0.16, done: () => { holding = true; j.onGrab(); } },
        { y: A.y + over, s: 0.26 },
        { ...at(B), s: ride(A.y, B.y) },
        { y: B.y, s: 0.3 },
        { grip: 0.5, s: 0.16, done: finish },
        { y: B.y + over, s: 0.26 },
        { ...aim(rest.r), y: rest.y, lift: rest.lift, grip: 0.3, s: ride(B.y - RIDE, rest.lift) },
      ];
      start = { ...pos };
      t = 0;
      return;
    }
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
      for (const key of ['yaw', 'reach', 'y', 'grip', 'lift'] as const) if (st[key] !== undefined) pos[key] = start[key] + (st[key]! - start[key]) * k;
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
    // the box follows the hand as last drawn, so the two stay together
    s.draw(pose, () => {
      hand = held;
      if (!b.lift) carry(b.y);
    });
    if (b.lift) ride();
  });
  let hand = solve().held;
  const carry = (floor: number) => (holding && job ? job.onMove({ x: hand.x, y: floor + hand.y }) : 0);
  /** Page, box, platform and arm move here, together, once per picture. */
  const ride = () => {
    const floor = b.y - pos.lift * scale * Math.cos(TILT);
    const at = floor + carry(floor);
    cv.style.transform = `translate3d(0, ${at + BELOW * scale - h}px, 0)`;
    b.lift?.onLift(at);
  };
  s.draw(solve().pose, () => {
    if (b.lift) ride();
    cv.style.opacity = '1';
  });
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
