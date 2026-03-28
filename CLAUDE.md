# Agent Office

A 3D spatial platform for monitoring and controlling robots and AI agents in a shared Digital Twin environment. Humans remotely observe three coexisting intelligences — Human, Physical AI (Robot), and Virtual AI Agent — interacting within a unified spatial interface. Built with Three.js.

## Product Direction

- **Core concept**: Digital Twin + Physical AI monitoring platform — a spatial interface where humans remotely monitor and control robots and virtual AI agents in a shared 3D environment
- **Why 3D**: The 3D environment represents a physical space where robots operate. Humans need spatial context to monitor and control what's happening remotely — 2D cannot express this.
- **Three intelligences**: Human + Robot (Physical AI) + Virtual AI Agent coexisting in a single platform
- **Industry gap**: No single platform exists to monitor a fleet of robots + virtual AI agents together in a shared spatial environment. This sits at the intersection of 3D Spatial Computing + Robotics + AI + IoT.
- **Trend**: NVIDIA GTC/CES centered on "Physical AI" — merging physical and digital worlds with AI as the connective layer. Massive industry-wide demand for Digital Twin platforms.
- **See**: `PRD-agent-office.md` for full product spec

## Tech Stack

- **Frontend**: Vanilla JS (ES modules), Three.js (CDN via import maps), CSS2DRenderer for labels
- **Backend**: Minimal Express proxy for Claude API (`server.js`)
- **No build tools** — no webpack, no bundler. Pure ES modules with import maps.
- **No Blender** — all 3D geometry is procedural (code-generated)

## Project Structure

```
agent_office/
├── index.html              # Entry point, loads Three.js via import map
├── style.css               # Dark theme UI, sidebar, status bar, chat bubbles
├── server.js               # Express proxy for Claude API
├── package.json            # express + cors only
├── PRD-agent-office.md     # Product Requirements Document
├── js/
│   ├── main.js             # Boot: init scene, start loops
│   ├── scene/              # Renderer, camera, lighting
│   ├── office/             # Floor, walls, furniture, zones, layout
│   ├── agents/             # Agent mesh, state machine, pathfinding, animation
│   ├── ai/                 # Claude client, agent brain, conversations, meetings
│   └── ui/                 # Chat bubbles, panels, status bar, transcript
├── assets/textures/        # Minimal textures (grid, noise)
├── obsidian/
│   ├── daily/              # Daily dev logs
│   └── ideas/              # Idea notes
└── frames_ig/              # Reference images
```

## Architecture Decisions

- **OrthographicCamera** for isometric view (not perspective) — consistent scale, diorama feel
- **Procedural geometry** for all furniture/characters — no GLTF pipeline, instant load, easy to tweak
- **CSS2DRenderer** for text labels — crisp at any zoom, styled with CSS
- **Server proxy** for Claude API — never expose API keys in client code
- **Staggered AI calls** — agents decide actions every 15-45s (randomized), ~8-24 API calls/min

## Workflow

- Always use `/frontend-design` skill when building or editing HTML files
- All `.md` file outputs must be written in English

## Coding Conventions

- ES module syntax (`import`/`export`), no CommonJS
- Classes for scene objects and managers
- Pure functions for furniture/prop creation (`createDesk()`, `createChair()`, etc.)
- Constants in `js/utils/Constants.js` — colors, sizes, speeds
- camelCase for variables/functions, PascalCase for classes
- No TypeScript — keep it simple

## Commands

```bash
# Development (no AI, static serving)
python3 -m http.server 3000
# or
npx serve .

# Full stack with AI
npm install
ANTHROPIC_API_KEY=sk-ant-... npm start
```
