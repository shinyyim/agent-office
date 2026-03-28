import { AGENTS } from '../utils/Constants.js';

const PERSONALITIES = {
  aria: 'Creative, opinionated about design, passionate about materials and spatial aesthetics. References real furniture brands. Uses Flux AI to render chair concepts as part of her normal design workflow.',
  ben: 'Logical, methodical, loves clean systems. References real tech (sensors, APIs, protocols). Thinks in data flows and architecture diagrams.',
  clara: 'Organized, diplomatic, deadline-focused. Thinks in dependencies and milestones. Keeps cross-discipline work connected.',
  dave: 'Trend-obsessed, culturally plugged in. References Instagram, TikTok, Dezeen, Hypebeast. Knows what MZ generation wants. Always has a viral reference.',
  elena: 'Empathetic, user-focused, advocates for simplicity. Thinks about what feels magical vs creepy. Obsessed with the customer journey.',
  frank: 'Brand-obsessed, systems thinker. Thinks in visual identity, typography, and brand consistency. References HAY, Hem, Floyd branding. Cares about how every touchpoint feels cohesive.',
};

export class ChatSystem {
  constructor(agentManager) {
    this.agentManager = agentManager;
    this._history = {}; // per-agent conversation history
    this._peerHistory = {}; // agent-to-agent conversation history
    this._queue = [];   // response queue for /all
    this._processing = false;
    this._peerChatActive = false;

    // Callback for UI to display agent-to-agent messages
    this.onPeerMessage = null; // (agent, text) => void

    // Init history for each agent
    for (const def of AGENTS) {
      this._history[def.id] = [];
    }
  }

  // Command handler — set externally
  onCommand = null; // (commandName) => void

  // Check for action commands in the message
  _checkCommands(message) {
    const lower = message.toLowerCase();
    // Lounge gather commands
    if (lower.includes('라운지') && (lower.includes('모이') || lower.includes('모여') || lower.includes('가자') || lower.includes('집합'))) {
      if (this.onCommand) this.onCommand('lounge');
      return true;
    }
    // Meeting commands
    if ((lower.includes('회의') || lower.includes('미팅')) && (lower.includes('하자') || lower.includes('시작') || lower.includes('모이') || lower.includes('모여') || lower.includes('집합'))) {
      if (this.onCommand) this.onCommand('meeting');
      return true;
    }
    return false;
  }

  // Parse user input: returns { target: 'aria' | 'all' | null, message: string }
  parseInput(input) {
    const trimmed = input.trim();

    // /all message
    if (trimmed.toLowerCase().startsWith('/all ')) {
      return { target: 'all', message: trimmed.slice(5).trim() };
    }

    // /agentname message
    const match = trimmed.match(/^\/(\w+)\s+(.*)/s);
    if (match) {
      const name = match[1].toLowerCase();
      const agent = AGENTS.find(a => a.id === name || a.name.toLowerCase() === name);
      if (agent) {
        return { target: agent.id, message: match[2].trim() };
      }
    }

    // No slash — send to a random available agent
    return { target: null, message: trimmed };
  }

  // Send message and get response(s)
  async send(input, onResponse) {
    const { target, message } = this.parseInput(input);

    if (!message) return;

    // Check for action commands
    this._checkCommands(message);

    if (target === 'all') {
      // All agents respond in sequence
      for (const agent of this.agentManager.agents) {
        const reply = await this._askAgent(agent, message);
        onResponse(agent, reply);
        // Small delay between responses
        await new Promise(r => setTimeout(r, 800));
      }
    } else if (target) {
      // Specific agent
      const agent = this.agentManager.agents.find(a => a.id === target);
      if (agent) {
        const reply = await this._askAgent(agent, message);
        onResponse(agent, reply);
      }
    } else {
      // Random agent responds
      const agents = this.agentManager.agents;
      const agent = agents[Math.floor(Math.random() * agents.length)];
      const reply = await this._askAgent(agent, message);
      onResponse(agent, reply);
    }
  }

  /**
   * Start an AI-powered conversation between two agents.
   * Called by AgentManager on proximity or scheduled meeting.
   * @param {Agent} agentA - initiator
   * @param {Agent} agentB - responder
   * @param {object} context - { trigger: 'proximity'|'meeting'|'schedule', location: string }
   * @param {number} turns - number of back-and-forth exchanges (default 2)
   */
  async startPeerChat(agentA, agentB, context = {}, turns = 2) {
    if (this._peerChatActive) return;
    this._peerChatActive = true;

    const pairKey = [agentA.id, agentB.id].sort().join('-');
    if (!this._peerHistory[pairKey]) this._peerHistory[pairKey] = [];
    const history = this._peerHistory[pairKey];

    // Keep history manageable
    if (history.length > 16) {
      this._peerHistory[pairKey] = history.slice(-8);
    }

    const defA = AGENTS.find(a => a.id === agentA.id);
    const defB = AGENTS.find(a => a.id === agentB.id);

    const conversationLog = [];

    try {
      for (let i = 0; i < turns; i++) {
        // Agent A speaks
        const replyA = await this._askPeer(
          { name: defA.name, role: defA.role, personality: PERSONALITIES[defA.id], task: agentA.task },
          { name: defB.name, role: defB.role, personality: PERSONALITIES[defB.id], task: agentB.task },
          context,
          history
        );

        history.push({ role: 'assistant', content: `[${defA.name}]: ${replyA}` });
        conversationLog.push({ speaker: defA.name, text: replyA });
        agentA.showBubble(replyA, 5);
        if (this.onPeerMessage) this.onPeerMessage(agentA, replyA);

        // Log activity
        this._logActivity(agentA.id, defA.name, defA.role, 'spoke', `To ${defB.name}: ${replyA}`);

        await new Promise(r => setTimeout(r, 2500));

        // Agent B responds
        const replyB = await this._askPeer(
          { name: defB.name, role: defB.role, personality: PERSONALITIES[defB.id], task: agentB.task },
          { name: defA.name, role: defA.role, personality: PERSONALITIES[defA.id], task: agentA.task },
          context,
          history
        );

        history.push({ role: 'assistant', content: `[${defB.name}]: ${replyB}` });
        conversationLog.push({ speaker: defB.name, text: replyB });
        agentB.showBubble(replyB, 5);
        if (this.onPeerMessage) this.onPeerMessage(agentB, replyB);

        this._logActivity(agentB.id, defB.name, defB.role, 'spoke', `To ${defA.name}: ${replyB}`);

        if (i < turns - 1) await new Promise(r => setTimeout(r, 2500));
      }
    } catch (err) {
      console.error('Peer chat error:', err);
    }

    // Save full conversation to file
    this._logConversation(
      { id: agentA.id, name: defA.name, role: defA.role },
      { id: agentB.id, name: defB.name, role: defB.role },
      context,
      conversationLog
    );

    this._peerChatActive = false;
  }

  async _askPeer(speaker, listener, context, history) {
    // Build messages: convert history to user/assistant alternation
    const messages = [];

    if (history.length === 0) {
      // First message — prompt to initiate
      messages.push({
        role: 'user',
        content: `You just ran into ${listener.name} (${listener.role}) at the ${context.location || 'office'}. ${listener.name} is working on: ${listener.task}. Start a brief work conversation.`
      });
    } else {
      // Continue conversation
      const lastMsg = history[history.length - 1];
      messages.push({
        role: 'user',
        content: `${lastMsg.content}\n\nRespond naturally as ${speaker.name}. Keep it brief.`
      });
    }

    try {
      const res = await fetch('/api/agent-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          agentA: speaker,
          agentB: listener,
          context,
          history: messages,
        }),
      });

      const data = await res.json();
      if (data.error) return `(${data.error})`;
      return data.text || '...';
    } catch (err) {
      return '(connection error)';
    }
  }

  get isPeerChatActive() {
    return this._peerChatActive;
  }

  // ── File logging ──

  _logActivity(agentId, agentName, agentRole, action, detail) {
    fetch('/api/log-activity', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ agentId, agentName, agentRole, action, detail }),
    }).catch(() => {});
  }

  _logConversation(agentA, agentB, context, messages) {
    fetch('/api/log-conversation', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        agentA,
        agentB,
        location: context.location || 'office',
        trigger: context.trigger || 'proximity',
        messages,
      }),
    }).catch(() => {});
  }

  async _askAgent(agent, userMessage) {
    // Add to history
    const history = this._history[agent.id];
    history.push({ role: 'user', content: `[Boss]: ${userMessage}` });

    // Keep last 10 messages
    if (history.length > 10) {
      this._history[agent.id] = history.slice(-10);
    }

    const def = AGENTS.find(a => a.id === agent.id);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: this._history[agent.id],
          agentName: def.name,
          agentRole: def.role,
          agentPersonality: PERSONALITIES[def.id] || '',
        }),
      });

      const data = await res.json();

      if (data.error) {
        return `(${data.error})`;
      }

      const reply = data.text;
      // Add agent reply to history
      this._history[agent.id].push({ role: 'assistant', content: reply });

      // Log
      this._logActivity(agent.id, def.name, def.role, 'replied-to-boss', reply);

      return reply;
    } catch (err) {
      return '(connection error)';
    }
  }
}
