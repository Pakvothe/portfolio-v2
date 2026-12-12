# Franco Ortiz - Portfolio

![Portfolio Preview](src/assets/thumbnail.webp)

## Overview

Personal site of Franco Ortiz, Technical Product Manager for payments at belo and former Frontend & Mobile Lead. A point-cloud globe in raw WebGL morphs as you scroll (globe, phone, network, stack, ring) and the content moves with it. Side project: [i1n](https://i1n.ai).

**Live:** [franco-ortiz.com](https://franco-ortiz.com/)

## Tech Stack

- **Framework:** Astro (static)
- **3D:** raw WebGL in TypeScript, no libraries (~37 KB), lazy-loaded after first paint
- **Styling:** TailwindCSS
- **Icons:** astro-icon (Lucide + Simple Icons)
- **Font:** Inter Variable (self-hosted via @fontsource)
- **Images:** Astro Image optimization (astro:assets)
- **Deploy:** GitHub Pages via GitHub Actions
- **Package Manager:** Bun

## Project Structure

```
src/
├── layouts/Layout.astro       # Base layout, meta tags, SEO, global styles
├── pages/
│   ├── index.astro            # Main page
│   ├── cv/                    # Resume as HTML (hybrid, product, engineering)
│   └── 404.astro              # Redirect to /
├── components/
│   ├── Sidebar.astro          # Desktop sidebar + mobile bottom bar
│   ├── MainSection.astro      # Hero with stats and rotating lines
│   ├── AboutSection.astro     # About / bio
│   ├── WorkSection.astro      # Experience timeline + case study
│   ├── ProjectsSection.astro  # Featured projects
│   ├── SectionHead.astro      # Section headings
│   ├── ContactSection.astro   # Contact info
│   └── Footer.astro           # Footer
├── scripts/globe/             # WebGL world (world.ts), shapes, scroll choreography (boot.ts)
├── utils/                     # Static data (work, projects, about, cv)
└── assets/                    # Images (optimized at build time)

public/
├── CNAME                      # Custom domain
├── llms.txt                   # AI crawler context
├── robots.txt                 # Crawler rules
├── sitemap.xml                # Sitemap
├── site.webmanifest           # PWA manifest
└── .well-known/security.txt   # Security contact
```

## Development

```bash
bun install
bun run dev       # Start dev server
bun run build     # Build for production
bun run preview   # Preview production build
./scripts/build-cv.sh   # Regenerate the three resume PDFs in public/ (needs Chrome)
```

## Connect

- [LinkedIn](https://www.linkedin.com/in/franco-david-ortiz/)
- [GitHub](https://github.com/Pakvothe)
- [X](https://x.com/fortiz_dev)
- [Email](mailto:fr.dv.ortiz@gmail.com)

## License

MIT License - Copyright (c) 2026 Franco Ortiz
