# Mohammed Azizullah: Portfolio

Portfolio of a UAV Systems Engineer. Live at **https://mdazullah.github.io/My-Portfolio/**.

Built with React 18, TypeScript, Vite, Tailwind CSS and Three.js. The drone, robots and project films are modelled and rendered in Blender.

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
