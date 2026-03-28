import * as THREE from 'three';
import { Agent, STATE } from './Agent.js';
import { AGENTS, ZONES } from '../utils/Constants.js';

export class AgentManager {
  constructor(scene, officeLayout) {
    this.agents = [];
    this.selected = null;
    this.officeLayout = officeLayout;

    this._nextDecision = {};
    this._decisionInterval = { min: 10, max: 25 };

    // Track which seats are occupied (key = "x,y,z" rounded, value = agent id)
    this._occupiedSeats = new Map();

    // Map agent id → zone id for quick lookup
    this._agentZone = {};

    // Proximity chat
    this._proximityCooldown = {};
    this._proximityRadius = 2.5;

    // Work loop — agents do actual work at their desk
    this._workTimer = {};
    this._workInterval = { min: 30, max: 60 }; // seconds between work sessions
    this._workActive = {}; // prevent overlapping work calls per agent

    // Group meeting state
    this._meetingActive = false;
    this._meetingTimer = 0;
    this._meetingDuration = 30; // seconds before auto-dismiss

    AGENTS.forEach((def, i) => {
      const deskPos = officeLayout.deskPositions[def.id];
      if (!deskPos) return;

      const agent = new Agent(def, deskPos);
      agent.state = STATE.WORKING;
      agent.zone = def.zone;
      agent.task = this._randomTask(def.role);
      scene.add(agent.mesh);
      this.agents.push(agent);

      this._agentZone[def.id] = def.zone;
      this._nextDecision[def.id] = 3 + i * 2;
    });
  }

  selectAgent(id) {
    if (this.selected) this.selected.deselect();
    const agent = this.agents.find(a => a.id === id);
    if (agent) {
      agent.select();
      this.selected = agent;
    }
    return agent;
  }

  deselectAll() {
    if (this.selected) this.selected.deselect();
    this.selected = null;
  }

  updateSimTime(simMinutes) {
    this._currentSimMinutes = simMinutes;
  }

  update(dt) {
    // Group meeting timer
    if (this._meetingActive) {
      this._meetingTimer -= dt;
      if (this._meetingTimer <= 0) {
        this.endMeeting();
      }
    }

    for (const agent of this.agents) {
      agent.update(dt);

      // Snap non-walking agents to correct platform Y
      if (agent.state !== STATE.WALKING) {
        const pos = agent.mesh.position;
        const platformY = this._getBestPlatformY(pos.x, pos.y, pos.z);
        pos.y = platformY;
      }

      // Proximity-based conversations
      this._checkProximity(agent, dt);

      // Work loop — do actual work when at desk
      this._checkWork(agent, dt);

      // Skip individual decisions during group meeting
      if (this._meetingActive) continue;

      this._nextDecision[agent.id] -= dt;
      if (this._nextDecision[agent.id] <= 0) {
        this._makeDecision(agent);
        const { min, max } = this._decisionInterval;
        this._nextDecision[agent.id] = min + Math.random() * (max - min);
      }
    }
  }

  // ── Group Meeting ──

  callMeeting() {
    if (this._meetingActive) return;

    const seats = this.officeLayout.conferenceSeats;
    if (seats.length === 0) return;

    this._meetingActive = true;
    this._meetingTimer = this._meetingDuration;

    // Clear all occupied seats
    this._occupiedSeats.clear();

    // Shuffle agents for random seating
    const shuffled = [...this.agents].sort(() => Math.random() - 0.5);

    // Track seating pairs (facing each other: seat 0↔3, 1↔4, 2↔5)
    this._meetingPairs = [];

    const meetingPhrases = [
      'On my way!', 'Coming!', 'Be right there',
      'Heading over', 'Let\'s do this', 'Sure thing',
    ];
    shuffled.forEach((agent, i) => {
      if (i >= seats.length) return;
      const seat = seats[i].clone();
      this._claimSeat(seat, agent.id);
      agent.setPath([seat], STATE.MEETING);
      agent.task = 'Team meeting';
      agent.addLog('Called to team meeting');
      agent.showBubble(meetingPhrases[i % meetingPhrases.length], 3);
    });

    // Build facing pairs (0↔3, 1↔4, 2↔5)
    const half = Math.floor(seats.length / 2);
    for (let i = 0; i < half && i < shuffled.length; i++) {
      const facing = i + half;
      if (facing < shuffled.length) {
        this._meetingPairs.push([shuffled[i], shuffled[facing]]);
      }
    }

    // After agents arrive, trigger facing-pair conversations
    setTimeout(() => {
      this._startMeetingChats();
    }, 6000);
  }

  async _startMeetingChats() {
    if (!this._meetingPairs || !this._chatSystem) return;

    for (const [agentA, agentB] of this._meetingPairs) {
      if (this._chatSystem.isPeerChatActive) {
        await new Promise(r => setTimeout(r, 8000));
      }
      if (!this._meetingActive) break;

      // Face each other
      agentA.mesh.lookAt(agentB.mesh.position.clone().setY(agentA.mesh.position.y));
      agentB.mesh.lookAt(agentA.mesh.position.clone().setY(agentB.mesh.position.y));

      await this._chatSystem.startPeerChat(agentA, agentB, {
        trigger: 'meeting',
        location: 'meeting room',
      }, 2);

      await new Promise(r => setTimeout(r, 2000));
    }
  }

  callLounge() {
    if (this._meetingActive) return;

    const seats = this.officeLayout.loungeSeats;
    if (seats.length === 0) return;

    this._meetingActive = true;
    this._meetingTimer = this._meetingDuration;

    this._occupiedSeats.clear();

    const loungePhrases = [
      'Chill time!', 'Let\'s hang', 'On my way',
      'Sounds good', 'Break time!', 'Coming!',
    ];
    this.agents.forEach((agent, i) => {
      if (i >= seats.length) return;
      const seat = seats[i].clone();
      this._claimSeat(seat, agent.id);
      agent.setPath([seat], STATE.BREAK);
      agent.task = 'Lounge hangout';
      agent.addLog('Heading to lounge');
      agent.showBubble(loungePhrases[i % loungePhrases.length], 3);
    });
  }

  endMeeting() {
    if (!this._meetingActive) return;

    this._meetingActive = false;
    this._meetingTimer = 0;
    this._occupiedSeats.clear();

    // Send everyone back to their desk
    const endPhrases = [
      'Back to work', 'Good meeting', 'Got it',
      'Sounds good', 'Let\'s go', 'Alright',
    ];
    this.agents.forEach((agent, i) => {
      agent.setPath([agent.deskPos.worldPos.clone()], STATE.WORKING);
      agent.task = this._randomTask(agent.role);
      agent.addLog('Meeting ended, returning to desk');
      agent.showBubble(endPhrases[i % endPhrases.length], 3);
    });
  }

  get isMeetingActive() {
    return this._meetingActive;
  }

  // ── Work loop ──

  _checkWork(agent, dt) {
    if (agent.state !== STATE.WORKING) return;
    if (this._workActive[agent.id]) return;

    if (!this._workTimer[agent.id]) {
      const { min, max } = this._workInterval;
      this._workTimer[agent.id] = min + Math.random() * (max - min);
    }

    this._workTimer[agent.id] -= dt;
    if (this._workTimer[agent.id] > 0) return;

    // Reset timer
    const { min, max } = this._workInterval;
    this._workTimer[agent.id] = min + Math.random() * (max - min);

    // Do work — Aria generates images periodically or when flagged
    this._workActive[agent.id] = true;
    if (agent.id === 'aria') {
      if (!this._ariaWorkCount) this._ariaWorkCount = 0;
      this._ariaWorkCount++;
      // Generate image if flagged by Dave OR every 3rd work cycle
      if (agent._pendingResearchHandoff || this._ariaWorkCount % 3 === 0) {
        agent._pendingResearchHandoff = false;
        this._doImageWork(agent);
        return;
      }
    }
    this._doWork(agent);
  }

  async _doWork(agent) {
    try {
      const res = await fetch('/api/agent-work', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          agentId: agent.id,
          agentName: agent.name,
          agentRole: agent.role,
          task: agent.task,
        }),
      });

      const data = await res.json();
      if (data.summary) {
        agent.showBubble(data.summary + '...', 5);
        agent.addLog(`Worked: ${data.file}`);
        if (this.onWorkComplete) {
          this.onWorkComplete(agent, data);
        }

        // ── Agent requests meeting ──
        if (data.meetRequest) {
          if (data.meetRequest === 'all') {
            this._callTeamSync(agent);
          } else {
            this._requestMeeting(agent, data.meetRequest);
          }
        }

        // ── Dave→Aria handoff for image generation (every 2nd cycle) ──
        if (agent.id === 'dave') {
          if (!this._daveWorkCount) this._daveWorkCount = 0;
          this._daveWorkCount++;
          if (this._daveWorkCount % 2 === 0 && !data.meetRequest) {
            this._handoffToAria(agent, data);
          }
        }
      }
    } catch (err) {
      console.error('Work error:', err);
    }
    this._workActive[agent.id] = false;
  }

  // ── Image generation (Aria + Flux via fal.ai) ──

  async _doImageWork(agent) {
    try {
      // Step 1: Generate prompt based on Dave's research
      agent.showBubble('Reading research references...', 4);
      agent.task = 'Generating chair design from research';
      agent.addLog('Creating image prompt from research');

      const promptRes = await fetch('/api/generate-prompt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agentId: agent.id }),
      });
      const promptData = await promptRes.json();
      if (!promptData.prompt) {
        this._workActive[agent.id] = false;
        return;
      }

      agent.showBubble('Generating chair concept...', 6);
      agent.addLog(`Prompt: "${promptData.prompt.slice(0, 50)}..."`);

      // Step 2: Generate image via fal Flux
      const imgRes = await fetch('/api/generate-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: promptData.prompt, agentId: agent.id }),
      });
      const imgData = await imgRes.json();
      console.log('Image generation result:', imgData);

      if (imgData.file) {
        agent.showBubble(`Design saved: ${imgData.file}`, 5);
        agent.addLog(`Generated: ${imgData.file}`);
        if (this.onWorkComplete) {
          this.onWorkComplete(agent, { file: imgData.file, summary: 'Chair concept generated' });
        }
      } else if (imgData.error) {
        agent.showBubble('Rendering failed, trying again later...', 3);
        agent.addLog(`Image gen error: ${imgData.error}`);
        console.error('Image gen error:', imgData.error);
      }
    } catch (err) {
      console.error('Image work error:', err);
      agent.showBubble('Render issue, will retry...', 3);
    }
    this._workActive[agent.id] = false;
  }

  // ── Cross-agent handoff workflows ──

  // ── Clara team sync — all agents gather and report status ──

  async _callTeamSync(clara) {
    if (this._meetingActive) return;

    clara.showBubble('Team sync — everyone to the meeting room', 4);
    clara.addLog('Called team sync meeting');

    // Call everyone to meeting room
    this.callMeeting();

    // Wait for agents to arrive (8 seconds)
    await new Promise(r => setTimeout(r, 8000));

    // Clara opens the meeting
    clara.showBubble('Alright team, quick status update. Where are we?', 5);
    if (this.onTeamSync) this.onTeamSync(clara, 'Alright team, quick status update. Where are we?');
    await new Promise(r => setTimeout(r, 3000));

    // Each non-Clara agent gives status update
    const others = this.agents.filter(a => a.id !== 'clara');
    for (const agent of others) {
      try {
        const res = await fetch('/api/agent-chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            agentA: { name: agent.name, role: agent.role, personality: '', task: agent.task },
            agentB: { name: 'Clara', role: 'Project Manager', personality: '', task: 'Team sync' },
            context: { location: 'meeting room', trigger: 'team-sync' },
            history: [{ role: 'user', content: `Clara called a team sync meeting. Give a brief status update on your current work on the SHNY Chair project. What have you done, what's next, any blockers? Keep it to 2-3 sentences.` }],
          }),
        });
        const data = await res.json();
        if (data.text) {
          agent.showBubble(data.text, 6);
          if (this.onTeamSync) this.onTeamSync(agent, data.text);
        }
      } catch (e) {
        console.error('Team sync error:', e);
      }
      await new Promise(r => setTimeout(r, 3000));
    }

    // Clara wraps up
    try {
      const wrapRes = await fetch('/api/agent-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          agentA: { name: 'Clara', role: 'Project Manager', personality: '', task: 'Team sync wrap-up' },
          agentB: { name: 'Team', role: 'All', personality: '', task: '' },
          context: { location: 'meeting room', trigger: 'team-sync' },
          history: [{ role: 'user', content: `You just heard status updates from the team. Summarize key takeaways, flag any blockers or dependencies, and tell the team what to focus on next. Keep it to 2-3 sentences.` }],
        }),
      });
      const wrapData = await wrapRes.json();
      if (wrapData.text) {
        clara.showBubble(wrapData.text, 6);
        if (this.onTeamSync) this.onTeamSync(clara, wrapData.text);
      }
    } catch (e) {}

    // Log the full meeting
    await new Promise(r => setTimeout(r, 3000));

    // End meeting — everyone back to desk
    this.endMeeting();
  }

  _requestMeeting(requester, targetId) {
    const target = this.agents.find(a => a.id === targetId || a.name.toLowerCase() === targetId);
    if (!target) return;
    if (requester.id === target.id) return;
    if (requester.state === STATE.WALKING) return;
    if (target.state === STATE.WALKING) return;

    // Walk to target's desk
    const targetPos = target.deskPos.worldPos.clone();
    targetPos.x += 1.2;

    requester.showBubble(`Need to sync with ${target.name}`, 3);
    requester.addLog(`Walking to ${target.name}'s desk`);
    requester.task = `Syncing with ${target.name}`;
    requester.setPath([targetPos], STATE.TALKING);

    // If target is Aria and requester has research, flag for image gen
    if (target.id === 'aria' && requester.id === 'dave') {
      target._pendingResearchHandoff = true;
      target.addLog('Incoming research from Dave — will generate concepts');
    }

    // Safety: return to desk after 30s
    setTimeout(() => {
      if (requester.state !== STATE.WORKING) {
        requester.setPath([requester.deskPos.worldPos.clone()], STATE.WORKING);
        requester.task = this._randomTask(requester.role);
      }
    }, 30000);
  }

  _handoffToAria(dave, workData) {
    const aria = this.agents.find(a => a.id === 'aria');
    if (!aria) return;
    if (aria.state === STATE.WALKING) return;
    if (dave.state === STATE.WALKING) return;

    // Dave walks to Aria's desk
    const ariaPos = aria.deskPos.worldPos.clone();
    ariaPos.x += 1.2;

    dave.showBubble('Got some references for you, Aria', 3);
    dave.addLog('Heading to Aria with research findings');
    dave.task = 'Sharing research with Aria';
    dave.setPath([ariaPos], STATE.TALKING);

    // Flag Aria to generate images on her next work cycle
    aria._pendingResearchHandoff = true;
    aria.addLog('Incoming research from Dave — will generate concepts');

    // After proximity chat ends, Dave returns to desk automatically
    // via _resumeAfterChat. If not, force return after 30s.
    setTimeout(() => {
      if (dave.state !== STATE.WORKING) {
        dave.setPath([dave.deskPos.worldPos.clone()], STATE.WORKING);
        dave.task = this._randomTask(dave.role);
      }
    }, 30000);
  }

  // Callback for work output (set by main.js)
  onWorkComplete = null;

  // ── Proximity conversations ──

  _checkProximity(agent, dt) {
    // Cooldown per agent
    const cooldownKey = agent.id;
    if (!this._proximityCooldown[cooldownKey]) this._proximityCooldown[cooldownKey] = 0;
    this._proximityCooldown[cooldownKey] -= dt;
    if (this._proximityCooldown[cooldownKey] > 0) return;

    for (const other of this.agents) {
      if (other.id === agent.id) continue;

      const dx = agent.mesh.position.x - other.mesh.position.x;
      const dz = agent.mesh.position.z - other.mesh.position.z;
      const dist = Math.sqrt(dx * dx + dz * dz);

      // Use wider radius if both are in lounge
      const bothInLounge = agent.state === STATE.BREAK && other.state === STATE.BREAK;
      const radius = bothInLounge ? 5.0 : this._proximityRadius;

      if (dist < radius) {
        // Pair cooldown check
        const pairKey = [agent.id, other.id].sort().join('-');
        if (!this._proximityCooldown[pairKey]) this._proximityCooldown[pairKey] = 0;
        if (this._proximityCooldown[pairKey] > 0) continue;

        // If either is walking → stop them and pause for conversation
        const agentWasWalking = agent.state === STATE.WALKING;
        const otherWasWalking = other.state === STATE.WALKING;

        if (agentWasWalking) {
          agent._savedPath = [...agent.path];
          agent._savedTargetState = agent.targetState;
          agent.path = [];
          agent.state = STATE.TALKING;
        }
        if (otherWasWalking) {
          other._savedPath = [...other.path];
          other._savedTargetState = other.targetState;
          other.path = [];
          other.state = STATE.TALKING;
        }

        // Cooldown: lounge chats more frequent, walking encounters shorter cooldown
        const cooldownTime = bothInLounge ? (20 + Math.random() * 15)
          : (15 + Math.random() * 10);
        this._proximityCooldown[pairKey] = cooldownTime;
        this._proximityCooldown[cooldownKey] = 8;

        // Face each other
        agent.mesh.lookAt(other.mesh.position.clone().setY(agent.mesh.position.y));
        other.mesh.lookAt(agent.mesh.position.clone().setY(other.mesh.position.y));

        // Determine location context
        const location = bothInLounge ? 'lounge'
          : (agent.state === STATE.MEETING || other.state === STATE.MEETING) ? 'meeting room'
          : (agentWasWalking || otherWasWalking) ? 'hallway'
          : 'office';

        const trigger = (agentWasWalking || otherWasWalking) ? 'passing-by' : 'proximity';

        // Trigger real AI conversation if ChatSystem is available
        if (this._chatSystem && !this._chatSystem.isPeerChatActive) {
          this._chatSystem.startPeerChat(agent, other, {
            trigger,
            location,
          }, bothInLounge ? 3 : 2).then(() => {
            // Resume walking after conversation ends
            this._resumeAfterChat(agent, agentWasWalking);
            this._resumeAfterChat(other, otherWasWalking);
          });
        } else {
          // Fallback: canned phrases
          const topics = this._getProximityTopic(agent, other);
          agent.showBubble(topics[0], 4);
          setTimeout(() => {
            other.showBubble(topics[1], 4);
          }, 1500);

          // Resume walking after fallback chat
          setTimeout(() => {
            this._resumeAfterChat(agent, agentWasWalking);
            this._resumeAfterChat(other, otherWasWalking);
          }, 5000);
        }

        break;
      }
    }
  }

  _resumeAfterChat(agent, wasWalking) {
    if (wasWalking && agent._savedPath && agent._savedPath.length > 0) {
      agent.path = agent._savedPath;
      agent.targetState = agent._savedTargetState;
      agent.state = STATE.WALKING;
      agent._savedPath = null;
      agent._savedTargetState = null;
    } else if (wasWalking) {
      // No saved path, go back to desk
      agent.setPath([agent.deskPos.worldPos.clone()], STATE.WORKING);
    }
  }

  _getProximityTopic(a, b) {
    const topics = [
      [`Hey ${b.name}, how's ${b.task.toLowerCase()}?`, `Going well! What about your ${a.task.toLowerCase()}?`],
      [`Quick question about ${b.task.toLowerCase()}`, `Sure, what's up?`],
      [`Did you see the latest update?`, `Yes! Let me share my thoughts...`],
      [`We should sync on this`, `Agreed, let me pull up my notes`],
      [`I need your input on something`, `Of course, show me what you've got`],
      [`Any blockers on your end?`, `Actually, could use some help with this`],
      [`Great work on that last task`, `Thanks! Your feedback helped a lot`],
      [`Should we loop in the team?`, `Let's discuss first, then share`],
    ];
    return topics[Math.floor(Math.random() * topics.length)];
  }

  // ── Seat management ──

  _seatKey(pos) {
    return `${pos.x.toFixed(1)},${pos.y.toFixed(1)},${pos.z.toFixed(1)}`;
  }

  _claimSeat(pos, agentId) {
    const key = this._seatKey(pos);
    if (this._occupiedSeats.has(key)) return false;
    this._occupiedSeats.set(key, agentId);
    return true;
  }

  _releaseSeat(agentId) {
    for (const [key, id] of this._occupiedSeats) {
      if (id === agentId) {
        this._occupiedSeats.delete(key);
        return;
      }
    }
  }

  _getAvailableSeat(seats) {
    const available = seats.filter(s => !this._occupiedSeats.has(this._seatKey(s)));
    if (available.length === 0) return null;
    return available[Math.floor(Math.random() * available.length)].clone();
  }

  // ── Collision check ──

  _isPositionOccupied(pos, excludeId, minDist = 0.8) {
    for (const other of this.agents) {
      if (other.id === excludeId) continue;
      const dx = other.mesh.position.x - pos.x;
      const dz = other.mesh.position.z - pos.z;
      if (Math.sqrt(dx * dx + dz * dz) < minDist) return true;
      // Also check desk positions (don't stand on someone's chair)
      const ddx = other.deskPos.worldPos.x - pos.x;
      const ddz = other.deskPos.worldPos.z - pos.z;
      if (Math.sqrt(ddx * ddx + ddz * ddz) < 0.5) return true;
    }
    return false;
  }

  // Count how many agents are away from their desk
  _countAwayFromDesk() {
    return this.agents.filter(a =>
      a.state !== STATE.WORKING && a.state !== STATE.IDLE
    ).length;
  }

  // ── Platform Y helpers ──

  // When XZ overlaps multiple platforms, pick the one closest to agent's current Y
  _getBestPlatformY(x, currentY, z) {
    const matches = [];
    let fallbackY = 0;
    let fallbackDist = Infinity;

    for (const zone of ZONES) {
      const [zx, zy, zz] = zone.position;
      const [w, d] = zone.size;
      if (x >= zx - w / 2 && x <= zx + w / 2 &&
          z >= zz - d / 2 && z <= zz + d / 2) {
        matches.push(zy);
      }
      const dist = Math.sqrt((x - zx) ** 2 + (z - zz) ** 2);
      if (dist < fallbackDist) {
        fallbackDist = dist;
        fallbackY = zy;
      }
    }

    if (matches.length === 0) return fallbackY;
    if (matches.length === 1) return matches[0];

    // Multiple overlapping platforms — pick closest to current Y
    let bestY = matches[0];
    let bestDiff = Math.abs(currentY - matches[0]);
    for (let i = 1; i < matches.length; i++) {
      const diff = Math.abs(currentY - matches[i]);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestY = matches[i];
      }
    }
    return bestY;
  }

  // ── Decision making ──

  // Expose for ScheduleManager
  get exposedLayout() { return this.officeLayout; }

  /**
   * Check if schedule manager says agent has upcoming event — skip random decision
   */
  setScheduleManager(sm) {
    this._scheduleManager = sm;
  }

  setChatSystem(cs) {
    this._chatSystem = cs;
  }

  _makeDecision(agent) {
    if (agent.state === STATE.WALKING) return;

    // If agent has an upcoming scheduled event, don't wander off
    if (this._scheduleManager && this._scheduleManager.hasUpcoming(agent.id, this._currentSimMinutes || 0, 10)) {
      // Stay at desk and wait
      if (agent.state === STATE.MEETING || agent.state === STATE.BREAK) {
        this._releaseSeat(agent.id);
        agent.setPath([agent.deskPos.worldPos.clone()], STATE.WORKING);
        agent.task = 'Preparing for scheduled event';
        agent.addLog('Returning to desk for upcoming event');
      }
      return;
    }

    // If away from desk, always return first
    if (agent.state === STATE.MEETING || agent.state === STATE.BREAK || agent.state === STATE.TALKING) {
      this._releaseSeat(agent.id);
      const task = this._randomTask(agent.role);
      agent.setPath([agent.deskPos.worldPos.clone()], STATE.WORKING);
      agent.task = task;
      agent.addLog('Returning to desk');
      agent.showBubble(task, 3);
      return;
    }

    // Only make new decisions from WORKING state
    if (agent.state !== STATE.WORKING) return;

    // Max 2 agents away from desk at once
    if (this._countAwayFromDesk() >= 2) return;

    const roll = Math.random();

    if (roll < 0.25) {
      // Go to meeting (conference table) — also used for talking
      const seat = this._getAvailableSeat(this.officeLayout.conferenceSeats);
      if (seat && this._claimSeat(seat, agent.id)) {
        agent.setPath([seat], STATE.MEETING);
        agent.task = 'Heading to meeting';
        agent.addLog('Walking to conference room');
        agent.showBubble('Heading to meeting', 3);
      }
    } else if (roll < 0.4) {
      // Go to lounge — chat or relax
      const sofaSeats = this.officeLayout.loungeSeats;
      if (sofaSeats && sofaSeats.length > 0) {
        const seat = this._getAvailableSeat(sofaSeats);
        if (seat && this._claimSeat(seat, agent.id)) {
          agent.setPath([seat], STATE.BREAK);
          agent.task = 'Taking a break';
          agent.addLog('Going to lounge');
          agent.showBubble('Need a break', 3);
        }
      }
    } else if (Math.random() < 0.3) {
      // Occasionally share what they're working on
      agent.showBubble(agent.task, 4);
    }
  }

  _randomTask(role) {
    const tasks = {
      'Design Lead': [
        'Exploring chair material palette — ash vs walnut vs oak',
        'Developing SHNY brand color range for site',
        'Sketching chair form variations — shell vs frame',
        'Defining photography direction for product shots',
        'Creating mood board — minimal furniture references',
      ],
      'Engineer': [
        'Building product page HTML/CSS layout',
        'Coding chair configurator — color/material toggle',
        'Integrating Stripe checkout flow',
        'Optimizing site performance — lazy load images',
        'Setting up responsive grid for mobile',
      ],
      'Project Manager': [
        'Updating SHNY Chair project timeline',
        'Coordinating chair design → site build handoff',
        'Reviewing deliverable status across team',
        'Planning manufacturing timeline with prototyping phase',
        'Scheduling design review with full team',
      ],
      'Researcher': [
        'Researching viral chair designs trending on Instagram/TikTok',
        'Analyzing MZ generation furniture buying patterns',
        'Surveying trending brands — Hem, Faye Toogood, Dims, Floyd',
        'Studying chunky/soft/neo-retro chair trend aesthetics',
        'Researching what makes furniture go viral with MZ audience',
      ],
      'UX Designer': [
        'Wireframing product page — hero, specs, buy',
        'Designing chair configurator interaction',
        'Mapping checkout flow — cart to confirmation',
        'Prototyping mobile product browsing experience',
        'Testing product image gallery UX patterns',
      ],
      'Brand Designer': [
        'Developing SHNY logo — wordmark exploration',
        'Selecting typography system — display + body fonts',
        'Building brand color palette from Aria\'s chair colors',
        'Designing packaging concept for chair shipping',
        'Analyzing competitor brand identities — HAY, Hem, Floyd',
      ],
    };
    const list = tasks[role] || ['Working on SHNY Chair'];
    return list[Math.floor(Math.random() * list.length)];
  }
}
