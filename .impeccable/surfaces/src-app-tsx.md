---
version: 1
slug: "src-app-tsx"
primary_target: "src/App.tsx"
related_targets: ["index.html"]
---

## Scope
Single-page portfolio (index.html → src/App.tsx). Mode: Experience, but recruiters must find role, best projects, CV and contact within 10 s.

## Direction contract
THESIS: The page is one UAV mission flown over a PCB: each section is a waypoint on a dashed orange flight path. Refuses the stock dev-portfolio hero + icon-card grid + gradient headings.
OWN-WORLD: Ground-control-station chrome on a matte PCB ground (#14171A, panels #1D2226, hairline 1px borders, dot grid). Safety orange #FF6A13 only for flight path, active waypoint, primary actions; green only for real status. Barlow Condensed uppercase headings, Barlow body, IBM Plex Mono only for telemetry readouts.
STORY: Who (name, role) → what he builds (skills tied to repos) → career trace → survey of projects → contact.
FIRST VIEWPORT: Name, role, one-line intro, View projects / Download CV, direct links, telemetry strip and a landing pad the drone lifts off from.
SIGNATURE: Cursor-following quadcopter (stage 2) plus scroll-filled flight path linking waypoints.
CONSTRAINTS: Content renders before any WebGL; no invented facts, placeholders visible; keyboard-complete.
seed: none (unavailable)
