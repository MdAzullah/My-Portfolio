# Mohammed Azizullah - Portfolio Website

A modern, futuristic personal portfolio website showcasing projects and skills in Electronics & Communication Engineering, with focus on Embedded Systems, IoT, and AI/ML.

## Features

- **Futuristic Design**: Dark theme with neon cyan and green accents
- **Animated Components**: Smooth animations using Framer Motion
- **Responsive Layout**: Works seamlessly on mobile and desktop
- **Interactive Elements**: Hover effects, glowing elements, and smooth transitions
- **Project Filtering**: Filter projects by technology (C++, IoT, Python)
- **Contact Form**: Functional contact form for inquiries
- **Particle Background**: Animated particles for enhanced visual appeal
- **Loading Animation**: Professional loading screen
- **Smooth Scrolling**: Navigate between sections seamlessly

## Tech Stack

- **React 18** - Modern React with hooks
- **TypeScript** - Type-safe code
- **Vite** - Fast build tool and dev server
- **Tailwind CSS** - Utility-first CSS framework
- **Framer Motion** - Animation library
- **Lucide React** - Beautiful icons

## Project Structure

```
src/
├── components/
│   ├── Hero.tsx          # Hero section with typing animation
│   ├── About.tsx         # About section with skills
│   ├── Projects.tsx      # Projects section with filtering
│   ├── Resume.tsx        # Resume section with experience
│   ├── Contact.tsx       # Contact form and social links
│   ├── Footer.tsx        # Footer component
│   ├── Loading.tsx       # Loading screen
│   └── ParticleBackground.tsx  # Animated background
├── data/
│   └── projects.json     # Project data
├── App.tsx              # Main app component
├── main.tsx            # Entry point
└── index.css           # Global styles

```

## Getting Started

### Prerequisites

- Node.js (v16 or higher)
- npm or yarn

### Installation & Running

1. Install dependencies:
```bash
npm install
```

2. Run the development server:
```bash
npm run dev
```

3. Open your browser and navigate to `http://localhost:5173`

### Build for Production

```bash
npm run build
```

The built files will be in the `dist` folder.

### Deployment

Live at **https://mdazullah.github.io/My-Portfolio/**. Every push to `main` builds and deploys via GitHub Actions (`.github/workflows/deploy.yml`). One-time setup: repo **Settings → Pages → Source: GitHub Actions**.

### Type Checking

```bash
npm run typecheck
```

## Customization Guide

### Update Personal Information

1. **Name and Title**: Edit `src/components/Hero.tsx`
   - Change `fullText` constant for the typing animation
   - Update the name in the h1 tag

2. **About Section**: Edit `src/components/About.tsx`
   - Update the paragraphs with your own story
   - Modify the skills array with your skills and levels

3. **Projects**: Edit `src/data/projects.json`
   - Add/remove projects
   - Update titles, descriptions, tech stacks, and GitHub links
   - Change project images (use Pexels URLs or your own)

4. **Resume**: Edit `src/components/Resume.tsx`
   - Update experience and education arrays
   - Add your resume PDF to the `public` folder

5. **Contact**: Edit `src/components/Contact.tsx`
   - Update social links (GitHub, LinkedIn, Email)
   - Customize the form submission logic

### Color Customization

The portfolio uses cyan and green as primary colors. To change:

1. Search for color classes in components:
   - `cyan-*` for cyan colors
   - `green-*` for green colors
   - `blue-*` for blue colors

2. Replace with your preferred Tailwind colors

### Add More Sections

Create new components in `src/components/` and import them in `App.tsx`

## Performance Optimizations

- Lazy loading for project images
- Optimized animations with Framer Motion
- Efficient rendering with React hooks
- Minimal bundle size with Vite

## Browser Support

- Chrome (latest)
- Firefox (latest)
- Safari (latest)
- Edge (latest)

## License

This project is open source and available for personal use.

## Credits

- Design and Development: Mohammed Azizullah
- Icons: Lucide React
- Animations: Framer Motion
- Images: Pexels (royalty-free stock photos)

---

Built with love using React, TypeScript, and Tailwind CSS
