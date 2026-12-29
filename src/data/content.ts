// All site copy lives here. `null` renders as a visible [placeholder] on the page.
// Source of truth: the CV. Address, phone and date of birth stay off the public site on purpose.
import projectsData from './projects.json';
import type { ArtKind } from '../components/ProjectArt';

export const BASE = import.meta.env.BASE_URL;

export const profile = {
  name: 'Mohammed Azizullah',
  role: 'UAV Systems Engineer Intern',
  company: 'Enord' as string | null,
  study: 'B.Tech Electronics & Communication Engineering, MSIT Delhi',
  intro: 'I build and test UAV systems end to end: ArduPilot firmware on custom flight controllers, ROS 2 simulation, RTK GPS navigation and flight-log analysis.',
  cvUrl: null as string | null, // e.g. `${BASE}cv.pdf` after adding public/cv.pdf
  photoUrl: null as string | null, // e.g. `${BASE}photo.jpg` after adding public/photo.jpg
  email: 'mohammed.azizullah.eng@gmail.com',
  // Free access key from https://web3forms.com (sent to this email). Without it the form opens the visitor's mail app.
  formKey: null as string | null,
  github: 'https://github.com/MdAzullah',
  linkedin: 'https://www.linkedin.com/in/mohammed-azizullah',
};

export const about = [
  'I’m a UAV Systems Engineer Intern at Enord and a B.Tech Electronics & Communication Engineering student at Maharaja Surajmal Institute of Technology, Delhi. I work across the drone stack: ArduPilot firmware on a custom flight controller, ROS 2 and Gazebo simulation before deployment, and RTK GPS, sensor and power integration for survey-grade navigation.',
  'My interest is reliable autonomy: navigation and mapping with RTK GPS and LiDAR SLAM, fault and anomaly detection from flight data, and moving control software from simulation to real hardware.',
];

export type Project = {
  id: number;
  title: string;
  summary: string;
  art: ArtKind;
  context: string | null;
  problem: string;
  built: string;
  result: string | null;
  tech: string[];
  category: string;
  github: string | null;
  media: string | null; // e.g. `${BASE}projects/aerovane.jpg` (photo or screenshot)
  featured: boolean;
};
export const projects = projectsData as Project[];

const byTitle = (t: string) => projects.find((p) => p.title.startsWith(t))!;

export type Skill = { name: string; tools: string[]; usedIn: Project[]; note?: string };
export const skills: Skill[] = [
  { name: 'ArduPilot · MAVLink', tools: ['ArduPilot firmware', 'ArduPilot SITL', 'MAVLink', 'MAVROS', 'Mission Planner', 'Cube Orange / Pixhawk', 'SpeedyBee'], usedIn: [byTitle('AeroVane')], note: 'At Enord: ArduPilot firmware for the company’s custom flight controller; tuning Cube Orange and SpeedyBee controllers.' },
  { name: 'ROS 2 · Gazebo', tools: ['ROS 2 Humble', 'Gazebo', 'SLAM Toolbox', 'URDF / xacro', 'RViz2'], usedIn: [byTitle('Autonomous')], note: 'At Enord: drone control software built and simulated in ROS 2 and Gazebo before deployment.' },
  { name: 'RTK GPS & navigation', tools: ['Emlid Reach RS2', 'RTK GPS', 'LiDAR SLAM'], usedIn: [byTitle('Autonomous')], note: 'At Enord: RTK GPS, sensor and power integration for survey-grade navigation.' },
  { name: 'Embedded C', tools: ['ESP-IDF', 'ESP32', 'STM32', 'Arduino', 'UART · SPI · I2C · CAN'], usedIn: [byTitle('Guardian'), byTitle('Smart home')] },
  { name: 'PCB design', tools: ['KiCad', '2- and 4-layer boards', 'Gerber, BOM, assembly drawings'], usedIn: [byTitle('Smart home')] },
  { name: 'IoT', tools: ['MQTT', 'Firebase', 'GPS/GSM (A9G)'], usedIn: [byTitle('Guardian'), byTitle('Smart home')] },
  { name: 'C++', tools: ['C++17', 'std::thread and mutex', 'std::filesystem', 'OOP'], usedIn: [byTitle('Multi'), byTitle('Bank')] },
  { name: 'Python', tools: ['ROS 2 nodes (rclpy)'], usedIn: [byTitle('Autonomous')] },
  { name: 'TypeScript', tools: ['SolidJS', 'Node.js', 'Web Workers'], usedIn: [byTitle('AeroVane')] },
  { name: 'Linux & SBCs', tools: ['Ubuntu 22.04', 'Raspberry Pi', 'Jetson Nano', 'Git / GitHub'], usedIn: [] },
];

export type Entry = { kind: 'work' | 'education' | 'training'; title: string; org: string | null; dates: string | null; points: string[] };
export const experience: Entry[] = [
  {
    kind: 'work',
    title: 'UAV Systems Engineer Intern',
    org: 'Enord Private Limited',
    dates: 'Apr 2026 – Present',
    points: [
      'Developed ArduPilot-based firmware for the company’s custom flight controller.',
      'Built a custom HID-based RC controller, writing all its firmware and integrating the hardware.',
      'Build and simulate drone control software in ROS 2 Humble and Gazebo before deployment, supporting R&D prototyping.',
      'Integrate RTK GPS (Emlid Reach RS2), sensors and power systems for survey-grade navigation.',
      'Configure, calibrate and tune Cube Orange and SpeedyBee flight controllers in Mission Planner.',
      'Validate UAV subsystems from bench checks to test flights and field trials, tracing faults in hardware and firmware.',
    ],
  },
  {
    kind: 'education',
    title: 'B.Tech, Electronics & Communication Engineering',
    org: 'Maharaja Surajmal Institute of Technology, Delhi (GGSIPU)',
    dates: 'Aug 2024 – Jun 2027 (expected)',
    points: ['Direct second-year (lateral) entry after a three-year engineering diploma.'],
  },
  { kind: 'training', title: 'Internet of Things (IoT)', org: 'Samsung Innovation Campus', dates: 'Jun – Sep 2024', points: [] },
  { kind: 'training', title: 'Advanced Embedded Systems & PCB Designing', org: 'N.S.I.C, Delhi', dates: 'Jul – Oct 2023', points: [] },
  { kind: 'education', title: 'Diploma, Electronics & Communication Engineering', org: 'Guru Tegh Bahadur Polytechnic Institute, Delhi', dates: 'Aug 2021 – Jun 2024', points: [] },
];

export const SECTIONS = [
  { id: 'home', label: 'Home' },
  { id: 'about', label: 'About' },
  { id: 'skills', label: 'Skills' },
  { id: 'experience', label: 'Experience' },
  { id: 'projects', label: 'Projects' },
  { id: 'contact', label: 'Contact' },
] as const;
