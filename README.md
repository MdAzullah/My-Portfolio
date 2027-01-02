# Mohammed Azizullah: Portfolio

Portfolio of a UAV Systems Engineer: ArduPilot firmware, ROS 2 simulation, RTK GPS navigation and flight-log analysis.

![Home page with the drone taken apart above its landing pad](docs/preview.webp)

| | Link |
|---|---|
| Live site (from `main`) | https://mdazullah.github.io/My-Portfolio/ |
| On your own computer, after `npm run dev` | http://localhost:5173/My-Portfolio/ |

## What is on the page

- **Home:** a drone flies in from a random side, lands on an H pad, and comes apart as you scroll
- **Click to fly:** select the assembled drone and it takes off, hovers and lands again
- **Fly it yourself:** a 3D flight simulator (`src/game/`) with free flight, gate race, delivery, search and rescue, and inspection; calm or sport, day or sunset, wind. Keyboard (W/S up and down, A/D turn, arrows fly), game controller, drone transmitter by USB, or two touch sticks
- **Drone parts:** select a part of the taken-apart drone and it grows to the middle of the screen, with details, and can be turned by dragging
- **About:** a robot dog that walks and looks towards the cursor
- **Projects:** a short film for each of the six projects
- **Skills:** a robot arm that picks the chosen skill and sets it on the panel
- **Cursor drone:** follows the mouse, or your finger on touch screens, and locks onto links; "Land drone" in the menu switches it off
- The same experience on phones, tablets and laptops: on small screens the drone stays in view while it comes apart, and the arm rides on a lift beside the skills. Lighter versions for data saver, 2G and reduced motion

Built with React 18, TypeScript, Vite, Tailwind CSS and Three.js. The models and films are made in Blender.

## Set up on a new computer

Install [Git](https://git-scm.com) and [Node.js](https://nodejs.org) 20 or newer, then:

```bash
git clone https://github.com/MdAzullah/My-Portfolio.git
cd My-Portfolio
git switch fix/readability   # the new design, until it is merged into main
npm install
npm run dev
```

Open **http://localhost:5173/My-Portfolio/** (the `/My-Portfolio/` part is needed).

## Working on it

| Command | What it does |
|---|---|
| `npm run dev` | Local preview, updates as you save |
| `npm run typecheck` and `npm run lint` | Check the code |
| `npm run build` | Make the finished site in `dist/` |

Work on a branch, not on `main`: every push to `main` publishes the live site (`.github/workflows/deploy.yml`).

```bash
git pull                     # before starting, to get work from the other computer
git add -A
git commit -m "What changed"
git push                     # before switching computers
```

## Where things are

| To change | Edit |
|---|---|
| Name, role, about, experience, skills, contact | `src/data/content.ts` (name, role and links are also in `index.html`) |
| Projects | `src/data/projects.json` |
| Big drone: arrival, landing, scroll-driven parts | `src/components/DroneFilm.tsx`, files in `public/drone/` |
| Robot dog, cursor drone, robot arm | `src/robots/`, models in `public/robots/` |
| Colours and fonts | `tailwind.config.js`, `src/index.css` |

Slow connections, data saver and reduced motion get lighter versions (`src/lib/device.ts`).

## Blender sources (optional)

Only needed to change the 3D models or films; the finished files are already in `public/`. Made with Blender 5.3. Each script in `blender/` has its command in the first lines. The `encode-*.mjs` scripts also need the `sharp` package.
