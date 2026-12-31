# ShaderForge — WebGL2 / GLSL Procedural Motion Studio

**Design interactive 60fps WebGL2 shaders in the browser and compile them into zero-dependency React or standalone HTML embeds under 3 KB gzipped.**

No Three.js bloat. No heavy video backgrounds. Pure GPU-accelerated GLSL ES 3.00 shaders with spring-damped cursor physics, click shockwaves, live microphone FFT reactivity, real-time GLSL editing, and instant `.webm` / `.png` / React / HTML export.

## Features

- **6 Hand-Crafted Procedural WebGL2 Shaders:**
  - *Liquid Mercury* — Domain-warped FBM metallic specular fluid with cursor gravity & click shockwaves
  - *Iridescent Aurora Glass* — Fluted architectural glass refraction with thin-film chromatic dispersion
  - *Quantum Mesh Gradient* — Organic multi-pole mesh gradient with tactile cursor parallax
  - *Cyber Plasma Caustics* — Dual-layer Voronoi caustics with electric filament interference
  - *Obsidian Topographic Field* — Anti-aliased procedural elevation contours with magnetic cursor peaks
  - *Solar Warp Singularity* — Relativistic gravitational lensing accretion disk vortex
- **Live GPU Uniform Sculptor:** Adjust speed, scale, domain warp, cursor gravity, glow, film grain, and 4 chromatic channels in real time at 60fps.
- **Live GLSL ES 3.00 Editor:** Edit fragment shader code live with instant hot-recompilation and exact GPU compiler line diagnostics.
- **Real-Time Audio Reactivity:** Optional Web Audio API microphone FFT modulation drives shader dynamics live.
- **Hero Preview Overlay:** Preview your shader behind real landing-page typography before exporting.
- **Zero-Dependency Code Compiler:** Export clean, self-contained **React/TSX** components or **Standalone HTML/JS** files with exact raw & estimated gzip byte sizes.
- **Media Capture:** Capture high-res **PNG** frames or record **4-second 60fps `.webm` loops** directly from the WebGL2 canvas via `MediaRecorder`.

## Quick Start

```bash
npm install
npm run dev
```

Open `http://localhost:5173` in any modern browser with WebGL2 enabled.

## Build for Production

```bash
npm run build
npm run preview
```

## License

MIT — free to use, fork, and embed in commercial projects.
