---
paths:
  - "js/agents/**/*.js"
  - "js/ai/**/*.js"
---

# Agent System Rules

- 6 agents: Aria (Design Lead), Ben (Engineer), Clara (PM), Dave (Researcher), Elena (UX), Frank (Architect)
- Each agent has a unique color for identification
- Agent states: IDLE, WORKING, WALKING, TALKING, MEETING, BREAK, THINKING
- AI decisions via Claude API through server proxy at /api/chat
- Use claude-sonnet-4-20250514 for agent decisions (fast + cheap)
- Stagger API calls — don't call for all agents simultaneously
- Always parse AI responses as JSON with fallback to random valid action
- Keep conversation history per agent, trim to last 10 messages
- Meeting max participants: 6, max rounds: 3
