# Agent Office — Operating System Overview

AI agents autonomously work, converse, and collaborate in a 3D isometric office — each agent has a specialized role and produces real deliverables (research, images, code, brand specs) saved to a shared project folder. Agents trigger conversations through proximity, self-initiated meetings, and team syncs, with all interactions powered by real Claude API calls. The pipeline flows from research to design to code: Dave's trend research feeds Aria's Flux image generation, Frank's brand system informs Elena's UX, and Ben writes actual HTML/CSS/JS — all coordinated by Clara.

---

## Agent Roster

```
Dave    — Trend Researcher    (MZ trend analysis, competitor research, viral references)
Aria    — Design Lead         (Chair design, Flux AI image generation)
Frank   — Brand Designer      (Logo, typography, brand system, packaging)
Elena   — UX Designer         (Wireframes, checkout flow, configurator UX)
Ben     — Engineer            (Actual HTML/CSS/JS code production)
Clara   — Project Manager     (Timeline, coordination, team syncs)
```

## Autonomous Work Loop

Each agent works at their desk on a 30-60 second cycle:

```
Agent seated at desk (STATE.WORKING)
→ Claude API call with agent role + project context + previous work
→ Produces actual deliverable (code, specs, wireframes, research)
→ Auto-saved to chair_project/[agent_folder]/
→ Repeat
```

## Conversation Triggers

**1. Proximity (automatic)**
- Two agents within 2.5 units → real AI conversation starts
- Lounge radius expanded to 5.0 (more frequent casual chats)
- Walking agents detect others → stop → talk → resume path after

**2. Self-initiated meetings [MEET: name]**
- Agent's work output includes `[MEET: frank]` when needing input
- Agent walks to target's desk → proximity triggers conversation
- Returns to own desk after chat

**3. Team sync [MEET: all] (Clara)**
- Clara calls full team to meeting room
- Random seating shuffle each time
- Facing pairs converse (seat 0↔3, 1↔4, 2↔5)
- Each agent reports status → Clara summarizes → all return to desks

## Core Pipeline

```
Dave — trend research (MZ audience, viral furniture, pricing data)
  │   saves to research/ + auto-scrapes reference URLs and product images
  │   every 2nd work cycle → walks to Aria's desk
  ↓
Aria — reads research/ → generates Flux prompt via Claude
  │   fal.ai API → chair concept image → saved to design/*.jpg
  │   also generates on every 3rd work cycle independently
  ↓
Frank — reads design/ for visual direction
  │   produces brand specs (logo, colors, typography, packaging)
  │   saves structured specs to branding/
  ↓
Elena — reads branding/ + research/ for context
  │   produces wireframes and UX flows
  │   saves to ux/
  ↓
Ben — reads ux/ + branding/ for specs
  │   writes actual HTML/CSS/JS code files
  │   saves to engineering/*.html, *.css, *.js
  ↓
Clara — monitors all folders, coordinates dependencies
        calls [MEET: all] when team needs alignment
```

## File System as Shared Bus

```
chair_project/
├── research/        ← Dave (trend reports + source URLs)
├── design/          ← Aria (design specs + chair_concept_*.jpg)
├── branding/        ← Frank (logo, color hex, typography specs)
├── ux/              ← Elena (wireframes, flow maps)
├── engineering/     ← Ben (.html, .css, .js files)
├── management/      ← Clara (project plans, status reports)
├── scraping/        ← Auto-scraped web pages (markdown)
│   └── images/      ← Reference product images from URLs
├── conversations/   ← Full conversation logs (timestamped)
└── logs/            ← Per-agent activity logs (daily)
```

Agents share the same `chair_project/` directory. The server reads other agents' folders when generating work context — no explicit file-passing mechanism needed. The filesystem acts as the communication bus.

## Technical Stack

```
3D Scene     — Three.js (OrthographicCamera, CSS2DRenderer)
AI           — Claude API (Sonnet) via Express proxy
Image Gen    — fal.ai Flux (queue-based)
Web Scraping — Jina Reader API + fallback HTML strip
Frontend     — Vanilla JS, ES Modules, no build tools
```
