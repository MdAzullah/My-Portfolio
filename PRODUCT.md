# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Recruiters, engineering managers and potential clients evaluating MD Azizullah for robotics / UAV / embedded work. They skim: within 10 seconds they must find what he does, his best projects, his CV and how to contact him.

## Product Purpose
Personal portfolio of MD Azizullah, Robotics and UAV System Engineer at [Company] (placeholder until confirmed). Success = a visitor opens a project repo, downloads the CV, or sends a message.

## Positioning
Electronics engineer who builds across the whole stack of an uncrewed system: firmware (ESP-IDF, C), robot software (ROS 2, Gazebo, SLAM), and ground-station tooling (MAVLink telemetry, log analysis in the browser).

## Capabilities and Constraints
- Stack: React 18 + TypeScript + Vite + Tailwind; Three.js allowed for robots (built from primitives, no external 3D files).
- Hosted on GitHub Pages under `/My-Portfolio/`; deploys from `main` via `.github/workflows/deploy.yml`.
- Contact form has no backend; it opens the visitor's mail client (`mailto:`).
- Robots must never slow reading: text first, one shared canvas loaded after, works without WebGL, keyboard-accessible, "Land drone" toggle, respects prefers-reduced-motion.

## Brand Commitments
User-specified binding visual constraints: ground-control-station + PCB look; bg #14171A, panels #1D2226, text #E9ECEA, secondary #8E989C, safety orange #FF6A13 (dark text on orange), green #4CC38A only for real status; Barlow Condensed / Barlow / IBM Plex Mono (telemetry numbers only). No neon cyan/purple glow, glass cards, gradient text or fake data.

## Evidence on Hand
- Projects (real GitHub repos): AeroVane, Autonomous Indoor AMR, Guardian Beacon (Safty-device), Multi-threaded File Search, Bank Management System — see `src/data/projects.json`.
- Links: github.com/MdAzullah, linkedin.com/in/mohammed-azizullah, md.azizullah.engineer@gmail.com.
- Education: B.Tech ECE, 2021–2025, [University].
- Absent, must not be fabricated: company name, work experience entries, CV PDF, profile photo, project photos/videos, project results/metrics.

## Product Principles
1. Content is readable instantly; animation is an addition, never a gate.
2. Only real facts; missing facts are visible placeholders, not invented.
3. Every project links to working proof (its repo).
