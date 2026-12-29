// All site copy lives here. `null` renders as a visible [placeholder] on the page.
import projectsData from './projects.json';

export const BASE = import.meta.env.BASE_URL;

export const profile = {
  name: 'MD Azizullah',
  role: 'Robotics and UAV System Engineer',
  company: null as string | null,
  intro: 'Building drone telemetry tools, autonomous robots and embedded safety devices, from firmware to the browser.',
  cvUrl: null as string | null, // e.g. `${BASE}cv.pdf` after adding public/cv.pdf
  photoUrl: null as string | null, // e.g. `${BASE}photo.jpg` after adding public/photo.jpg
  email: 'md.azizullah.engineer@gmail.com',
  github: 'https://github.com/MdAzullah',
  linkedin: 'https://linkedin.com/in/mohammed-azizullah',
};

export const about = [
  'I’m an electronics engineer who builds the parts of uncrewed systems that have to work together: the firmware on the board, the robot software that makes decisions, and the ground tools that show what the vehicle is doing.',
  'I enjoy projects that make me solve real problems end to end, from wiring a GPS/GSM module to an ESP32 to replaying an ArduPilot flight log in the browser.',
];

export type Project = {
  id: number;
  title: string;
  problem: string;
  built: string;
  result: string | null;
  tech: string[];
  category: string;
  github: string;
  media: string | null; // e.g. `${BASE}projects/aerovane.jpg` (photo or screenshot)
  featured: boolean;
};
export const projects = projectsData as Project[];

const byTitle = (t: string) => projects.find((p) => p.title.startsWith(t))!;

export type Skill = { name: string; tools: string[]; usedIn: Project[] };
export const skills: Skill[] = [
  { name: 'MAVLink · ArduPilot · PX4', tools: ['MAVLink v1/v2', 'DataFlash logs', 'Telemetry bridges (UDP/TCP/WebSocket)'], usedIn: [byTitle('AeroVane')] },
  { name: 'ROS 2', tools: ['ROS 2 Humble', 'Gazebo Fortress', 'SLAM Toolbox', 'RViz2', 'LiDAR'], usedIn: [byTitle('Autonomous')] },
  { name: 'Embedded C', tools: ['ESP-IDF', 'ESP32', 'A9G GPS/GSM', 'Watchdogs and recovery'], usedIn: [byTitle('Guardian')] },
  { name: 'IoT', tools: ['Firebase Realtime Database', 'GSM SMS and calls', 'Web dashboards'], usedIn: [byTitle('Guardian')] },
  { name: 'C++', tools: ['C++17', 'std::thread and mutex', 'std::filesystem', 'OOP'], usedIn: [byTitle('Multi'), byTitle('Bank')] },
  { name: 'Python', tools: ['ROS 2 nodes (rclpy)'], usedIn: [byTitle('Autonomous')] },
  { name: 'TypeScript', tools: ['SolidJS', 'React', 'Node.js', 'Web Workers'], usedIn: [byTitle('AeroVane')] },
  { name: 'PCB design', tools: [], usedIn: [] },
];

export type Entry = { kind: 'work' | 'education'; title: string; org: string | null; dates: string | null; detail: string | null };
export const experience: Entry[] = [
  { kind: 'work', title: 'Robotics and UAV System Engineer', org: profile.company, dates: null, detail: null },
  { kind: 'education', title: 'B.Tech, Electronics & Communication Engineering', org: null, dates: '2021 – 2025', detail: null },
];

export const SECTIONS = [
  { id: 'home', label: 'Home' },
  { id: 'about', label: 'About' },
  { id: 'skills', label: 'Skills' },
  { id: 'experience', label: 'Experience' },
  { id: 'projects', label: 'Projects' },
  { id: 'contact', label: 'Contact' },
] as const;
