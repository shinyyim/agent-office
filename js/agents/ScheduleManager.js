import { STATE } from './Agent.js';

export class ScheduleManager {
  constructor(agentManager) {
    this.agentManager = agentManager;
    this.events = [];
    this._triggered = new Set();
  }

  /**
   * Add a scheduled event
   * @param {object} event
   *   - time: number (sim minutes, e.g. 600 = 10:00)
   *   - agents: string[] (agent ids)
   *   - location: 'conference' | 'lounge' | 'desk'
   *   - duration: number (seconds, real time)
   *   - label: string (description)
   */
  addEvent(event) {
    const id = `evt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const evt = { id, ...event, done: false };
    this.events.push(evt);
    this.events.sort((a, b) => a.time - b.time);
    return id;
  }

  removeEvent(id) {
    this.events = this.events.filter(e => e.id !== id);
    this._triggered.delete(id);
  }

  clearAll() {
    this.events = [];
    this._triggered.clear();
  }

  /**
   * Called every frame with current sim minutes
   */
  update(simMinutes) {
    for (const evt of this.events) {
      if (evt.done) continue;
      if (this._triggered.has(evt.id)) continue;

      // Trigger when sim time reaches event time (within 1 min window)
      if (simMinutes >= evt.time && simMinutes < evt.time + 2) {
        this._triggerEvent(evt);
        this._triggered.add(evt.id);
      }
    }
  }

  _triggerEvent(evt) {
    const am = this.agentManager;
    const agents = evt.agents
      .map(id => am.agents.find(a => a.id === id))
      .filter(Boolean);

    if (agents.length === 0) return;

    const location = evt.location || 'conference';
    let seats;
    let targetState;

    if (location === 'conference') {
      seats = am.officeLayout.conferenceSeats;
      targetState = STATE.MEETING;
    } else if (location === 'lounge') {
      seats = am.officeLayout.loungeSeats;
      targetState = STATE.BREAK;
    } else {
      // Send back to desk
      agents.forEach(agent => {
        agent.setPath([agent.deskPos.worldPos.clone()], STATE.WORKING);
        agent.task = evt.label || 'Scheduled work';
        agent.addLog(`📅 ${evt.label || 'Scheduled task'}`);
        agent.showBubble(evt.label || 'Back to work', 3);
      });
      evt.done = true;
      return;
    }

    // Release any currently held seats
    agents.forEach(a => am._releaseSeat(a.id));
    am._occupiedSeats.clear();

    agents.forEach((agent, i) => {
      if (i >= seats.length) return;
      const seat = seats[i].clone();
      am._claimSeat(seat, agent.id);
      agent.setPath([seat], targetState);
      agent.task = evt.label || 'Scheduled meeting';
      agent.addLog(`📅 ${evt.label || 'Scheduled event'}`);
      agent.showBubble(evt.label || 'Heading to meeting', 3);
    });

    // Auto-end after duration
    const duration = (evt.duration || 20) * 1000;
    setTimeout(() => {
      agents.forEach(agent => {
        am._releaseSeat(agent.id);
        agent.setPath([agent.deskPos.worldPos.clone()], STATE.WORKING);
        agent.task = am._randomTask(agent.role);
        agent.addLog('Scheduled event ended');
        agent.showBubble('Back to work', 3);
      });
      evt.done = true;
    }, duration);
  }

  /**
   * Check if an agent has a pending event within the next N sim minutes
   */
  hasUpcoming(agentId, simMinutes, windowMinutes = 5) {
    return this.events.some(evt =>
      !evt.done &&
      evt.agents.includes(agentId) &&
      evt.time > simMinutes &&
      evt.time <= simMinutes + windowMinutes
    );
  }

  /**
   * Get all future events (not done)
   */
  getUpcoming() {
    return this.events.filter(e => !e.done);
  }

  /**
   * Reset for new day
   */
  resetDay() {
    this.events.forEach(e => { e.done = false; });
    this._triggered.clear();
  }

  /**
   * Format sim minutes to HH:MM
   */
  static formatTime(simMinutes) {
    const h = Math.floor(simMinutes / 60) % 24;
    const m = Math.floor(simMinutes % 60);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  /**
   * Parse HH:MM to sim minutes
   */
  static parseTime(str) {
    const [h, m] = str.split(':').map(Number);
    if (isNaN(h) || isNaN(m)) return null;
    return h * 60 + m;
  }
}
