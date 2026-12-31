// What a click on a part of the hero drone shows. General facts about the component, and where Mohammed worked with it (from the CV entries in content.ts).
// `film`: middle and size of the part in the last anatomy picture, `own`: the same in its close-up; percent of the picture, written by blender/parts.py.
export type PartId = 'gps' | 'fc' | 'companion' | 'motor' | 'battery' | 'camera';
type Box = [x: number, y: number, w: number, h: number];
export type DronePart = {
  id: PartId;
  name: string;
  note: string; // under the label in the film
  does: string;
  facts: [label: string, value: string][];
  work?: string;
  film: Box;
  own: Box;
  zoom: number; // the motor is small beside its own propeller
};

export const droneParts: DronePart[] = [
  {
    id: 'gps', name: 'RTK GPS', note: 'Survey-grade position',
    does: 'Tells the drone where it is. It listens to satellites like a phone does, then removes the error using corrections from a base station on the ground.',
    facts: [['Accuracy', 'Centimetres instead of metres'], ['Mounted', 'High on a mast, with a clear view of the sky and away from magnetic noise'], ['Reports to', 'Flight controller']],
    work: 'At Enord: RTK GPS integration with Emlid Reach RS2 for survey-grade navigation.',
    film: [47.47, 16.88, 9.59, 16.03], own: [53.16, 48.18, 75.77, 94.44], zoom: 1,
  },
  {
    id: 'fc', name: 'Flight controller', note: 'ArduPilot firmware',
    does: 'Keeps the drone in the air. It measures every tilt and movement, compares it with what the pilot or the mission asks for, and corrects the speed of each motor many times a second.',
    facts: [['Runs', 'ArduPilot firmware'], ['Senses with', 'Gyroscope, accelerometer, compass and barometer'], ['Mounted', 'On soft dampers that absorb motor vibration'], ['Speaks', 'MAVLink']],
    work: 'At Enord: ArduPilot-based firmware for the company’s custom flight controller, and tuning of Cube Orange and SpeedyBee controllers.',
    film: [50.06, 29.39, 13.07, 9.7], own: [52.21, 56.3, 87.47, 61.84], zoom: 1,
  },
  {
    id: 'companion', name: 'Companion computer', note: 'ROS 2',
    does: 'Does the thinking that needs more power than the flight controller has: mapping, camera processing and planning a route. It then tells the flight controller where to go.',
    facts: [['Runs', 'Linux and ROS 2'], ['Talks through', 'MAVROS, which links ROS 2 and MAVLink'], ['Cooling', 'Aluminium heatsink in the propeller airflow']],
    work: 'At Enord: drone control software built and simulated in ROS 2 Humble and Gazebo before deployment.',
    film: [50.15, 40.05, 10.98, 6.06], own: [50.96, 53.12, 87.43, 43.8], zoom: 1,
  },
  {
    id: 'motor', name: 'Motors', note: 'Thrust and attitude',
    does: 'Four motors lift the drone and also steer it. Speeding up some and slowing down others makes it climb, lean and turn: there are no other moving controls.',
    facts: [['Type', 'Brushless: copper coils inside, magnets in the turning bell'], ['Turning', 'Neighbours spin in opposite directions, so the frame does not'], ['Driven by', 'One electronic speed controller each']],
    work: 'At Enord: checks from the bench to test flights and field trials, tracing faults in hardware and firmware.',
    film: [22.85, 43.02, 21.38, 11.78], own: [42.89, 49.43, 72.81, 33.49], zoom: 1.3,
  },
  {
    id: 'battery', name: 'Power', note: 'Battery and distribution',
    does: 'Feeds everything on board. The battery gives the motors their high current, while regulators make the lower, steady voltage the electronics need.',
    facts: [['Type', 'Lithium polymer, six cells, 22.2 V'], ['Feeds', 'Motors, flight controller, computer, GPS and camera'], ['Mounted', 'Low and in the middle, to keep the drone balanced']],
    work: 'At Enord: integration of sensors and power systems.',
    film: [49.35, 62.49, 10.84, 10.77], own: [52.71, 51.54, 57.39, 41.03], zoom: 1.1,
  },
  {
    id: 'camera', name: 'Camera', note: 'Stabilised gimbal',
    does: 'Gives a steady picture while the drone leans and shakes. Small motors in the gimbal turn the camera against every movement of the frame.',
    facts: [['Stabilised by', 'A gimbal with its own small motors'], ['Mounted', 'On rubber dampers at the front, below the frame'], ['Used for', 'Inspection, mapping and following a target']],
    film: [57.45, 65.7, 7.02, 8.41], own: [49.84, 57.94, 87.95, 90.59], zoom: 1,
  },
];
