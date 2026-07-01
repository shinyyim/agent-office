# Agent Office

**A visible workspace where AI agents do the work.**

Agent Office is a 3D isometric virtual office where six domain-specialized AI
agents autonomously work, converse, and collaborate — powered by real Claude API
calls. Each agent sits at a desk, produces real deliverables (research, images,
brand specs, wireframes, code) to a shared project folder, and self-organizes
through spatial proximity instead of workflow graphs.

## The idea

AI agents today are invisible — they run in terminals and return text. When
several collaborate, there's no way to see who is doing what, with whom, or why.
Agent Office gives agents a *place* to work, so their collaboration is spatial,
legible, and trustworthy: if you can see agents gathering in a meeting room, you
understand what's happening without reading logs.

## Agent roster

| Agent | Role |
|-------|------|
| Dave  | Trend Researcher — MZ trend analysis, competitor research, viral references |
| Aria  | Design Lead — chair design, Flux AI image generation |
| Frank | Brand Designer — logo, typography, brand system, packaging |
| Elena | UX Designer — wireframes, checkout flow, configurator UX |
| Ben   | Engineer — actual HTML / CSS / JS production |
| Clara | Project Manager — timeline, coordination, team syncs |

## How it works

**Autonomous work loop** — each agent works at their desk on a 30–60s cycle:
seated → Claude API call with role + project context + previous work → produces a
real deliverable → auto-saved to `chair_project/[agent]/` → repeat.

**Conversation triggers**

1. **Proximity** — two agents within range start a real AI conversation; walking
   agents detect others, stop, talk, then resume their path.
2. **Self-initiated meetings** — an agent emits `[MEET: name]` in its output,
   walks to that agent's desk, and talks before returning.
3. **Team sync** — Clara calls `[MEET: all]`; the team gathers in the meeting
   room, each reports status, Clara summarizes, and all return to their desks.

**Pipeline** — research → design → brand → UX → code:
Dave's trend research feeds Aria's Flux images, Frank's brand system informs
Elena's UX, and Ben writes real code — all coordinated by Clara, on one live
brief: designing and branding the **SHNY chair**.

**File system as shared bus** — every agent reads and writes to `chair_project/`
(`research/`, `design/`, `branding/`, `ux/`, `engineering/`), so deliverables
flow between agents without any central orchestrator.

## Stack

Three.js (3D isometric office) · Claude API (agent reasoning + conversation) ·
fal.ai / Flux (image generation) · Express + Node (server) · vanilla JS. An
Ollama fallback (`OLLAMA_URL` / `OLLAMA_MODEL`) lets agents run on a local model.

## Run

```bash
npm install

# create .env with your keys
#   ANTHROPIC_API_KEY=sk-ant-...
#   FAL_KEY=...                     # for Flux image generation
#   OLLAMA_URL / OLLAMA_MODEL       # optional: run agents on a local model
#   PORT=3000                       # optional (default 3000)

npm start
# open http://localhost:3000
```
