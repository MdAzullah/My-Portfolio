# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Recruiters, engineering managers and potential clients evaluating Mohammed Azizullah for robotics / UAV / embedded work. They skim: within 10 seconds they must find what he does, his best projects, his CV and how to contact him.

## Product Purpose
Personal portfolio of Mohammed Azizullah, UAV Systems Engineer Intern at Enord Private Limited (Apr 2026 – present) and B.Tech ECE student at MSIT Delhi. Success = a visitor opens a project repo, downloads the CV, or sends a message.

## Positioning
Electronics engineer who builds across the whole stack of an uncrewed system: firmware (ESP-IDF, C), robot software (ROS 2, Gazebo, SLAM), and ground-station tooling (MAVLink telemetry, log analysis in the browser).

## Capabilities and Constraints
- Stack: React 18 + TypeScript + Vite + Tailwind; Three.js allowed for robots (built from primitives, no external 3D files).
- Hosted on GitHub Pages under `/My-Portfolio/`; deploys from `main` via `.github/workflows/deploy.yml`.
- Contact form posts to FormSubmit (or Web3Forms when `profile.formKey` is set); no own backend.
- Robots must never slow reading: text first, one shared canvas loaded after, works without WebGL, keyboard-accessible, "Land drone" toggle, respects prefers-reduced-motion.

## Brand Commitments
User-specified binding visual constraints: ground-control-station + PCB look; bg #14171A, panels #1D2226, text #E9ECEA, secondary #8E989C, safety orange #FF6A13 (dark text on orange), green #4CC38A only for real status; Barlow Condensed / Barlow / IBM Plex Mono (telemetry numbers only). Hero carries a live flight display (src/components/Pfd.tsx) driven by the real drone state, never by invented data. No neon cyan/purple glow, glass cards, gradient text or fake data.

## Evidence on Hand
- Projects: AeroVane, Autonomous Indoor AMR, Guardian Beacon, Smart home automation (KiCad, no repo), Multi-threaded File Search, Bank Management System — see `src/data/projects.json`. Results come from the CV.
- Links: github.com/MdAzullah, linkedin.com/in/mohammed-azizullah, mohammed.azizullah.eng@gmail.com.
- Education and training: from the CV, in `src/data/content.ts` (experience).
- Absent, must not be fabricated: CV PDF, profile photo, project photos/videos, AMR result. Never publish home address, phone or date of birth.

## Product Principles
1. Content is readable instantly; animation is an addition, never a gate.
2. Only real facts; missing facts are visible placeholders, not invented.
3. Every project links to working proof (its repo).
