import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { buildAgentMesh } from './AgentRenderer.js';
import { MOVEMENT } from '../utils/Constants.js';

export const STATE = {
  IDLE: 'Idle',
  WORKING: 'Working',
  WALKING: 'Walking',
  TALKING: 'Talking',
  MEETING: 'Meeting',
  BREAK: 'Break',
};

export class Agent {
  constructor(def, deskPos) {
    this.id = def.id;
    this.name = def.name;
    this.role = def.role;
    this.color = def.color;
    this.animal = def.animal || 'fox';
    this.state = STATE.WORKING;
    this.task = 'Starting up';
    this.log = [{ time: '09:00', text: 'Arrived at office' }];

    // 3D mesh
    this.mesh = buildAgentMesh(def.color, def.animal || 'fox');
    this.mesh.position.copy(deskPos.worldPos);
    this.mesh.lookAt(deskPos.deskPos);

    // Name label (CSS2D)
    this.label = this._createLabel();
    this.mesh.add(this.label);

    // Speech bubble (CSS2D)
    this._bubbleDiv = null;
    this._bubbleObj = null;
    this._bubbleTimer = 0;

    // Random chatter timer
    this._chatTimer = 5 + Math.random() * 10;

    // Movement
    this.path = [];
    this.targetState = null;
    this.deskPos = deskPos;

    // Selection
    this.selected = false;
  }

  _createLabel() {
    const div = document.createElement('div');
    div.className = 'agent-label';
    const hex = '#' + this.color.toString(16).padStart(6, '0');
    div.innerHTML = `
      <div class="agent-label-name"><span class="agent-label-dot" style="background:${hex}"></span>${this.name}</div>
      <div class="agent-label-role">${this.role}</div>
    `;
    const label = new CSS2DObject(div);
    label.position.set(0, 1.5, 0);
    return label;
  }

  select() {
    this.selected = true;
    const ring = this.mesh.userData.ring;
    ring.material.opacity = 0.4;
  }

  deselect() {
    this.selected = false;
    const ring = this.mesh.userData.ring;
    ring.material.opacity = 0;
  }

  setPath(waypoints, targetState) {
    this.path = waypoints.map(p => p.clone());
    this.targetState = targetState;
    this.state = STATE.WALKING;
  }

  update(dt) {
    this._updateBubble(dt);
    this._updateChatter(dt);
    const parts = this.mesh.userData;
    const time = performance.now() * 0.001;

    switch (this.state) {
      case STATE.WALKING:
        this._updateWalking(dt, parts, time);
        break;

      case STATE.WORKING:
        // Typing motion (arms already forward at -0.65/-0.7)
        parts.rightArm.rotation.x = -(0.65 + Math.sin(time * 5.5) * 0.06);
        parts.leftArm.rotation.x = -(0.65 + Math.sin(time * 5.5 + 1.2) * 0.06);
        // Breathing
        parts.body.position.y = 0.6 + Math.sin(time * 1.8) * 0.003;
        break;

      case STATE.IDLE:
      case STATE.TALKING:
      case STATE.MEETING:
        // Gentle idle breathing
        parts.body.position.y = 0.6 + Math.sin(time * 1.5) * 0.004;
        parts.leftArm.rotation.x = -0.3;
        parts.rightArm.rotation.x = -0.3;
        parts.leftLeg.rotation.x = 0;
        parts.rightLeg.rotation.x = 0;
        break;

      case STATE.BREAK:
        // Relaxed pose at sofa — gentle breathing, arms down
        parts.body.position.y = 0.6 + Math.sin(time * 1.2) * 0.003;
        parts.leftArm.rotation.x = -0.1;
        parts.rightArm.rotation.x = -0.15;
        parts.leftLeg.rotation.x = 0;
        parts.rightLeg.rotation.x = 0;
        break;
    }
  }

  _updateWalking(dt, parts, time) {
    if (this.path.length === 0) {
      this.state = this.targetState || STATE.IDLE;
      this.targetState = null;
      return;
    }

    const target = this.path[0];
    const pos = this.mesh.position;

    // Instantly snap Y to target platform height (no floating between platforms)
    pos.y = target.y;

    const dx = target.x - pos.x;
    const dz = target.z - pos.z;
    const horizDist = Math.sqrt(dx * dx + dz * dz);

    if (horizDist < MOVEMENT.arrivalThreshold) {
      pos.copy(target);
      this.path.shift();
      return;
    }

    const step = MOVEMENT.walkSpeed * dt;
    const nx = dx / horizDist;
    const nz = dz / horizDist;
    pos.x += nx * step;
    pos.z += nz * step;

    // Face walking direction (only horizontal)
    const lookTarget = new THREE.Vector3(pos.x + nx, pos.y, pos.z + nz);
    this.mesh.lookAt(lookTarget);

    // Walk animation
    parts.leftLeg.rotation.x = Math.sin(time * 8) * 0.4;
    parts.rightLeg.rotation.x = Math.sin(time * 8 + Math.PI) * 0.4;
    parts.leftArm.rotation.x = Math.sin(time * 8 + Math.PI) * 0.25;
    parts.rightArm.rotation.x = Math.sin(time * 8) * 0.25;
    parts.body.position.y = 0.6 + Math.abs(Math.sin(time * 16)) * 0.012;
  }

  showBubble(text, duration = 3) {
    // Remove existing bubble
    this._removeBubble();

    const div = document.createElement('div');
    div.className = 'chat-bubble';
    div.textContent = text;

    const obj = new CSS2DObject(div);
    obj.position.set(0, 2.1, 0);
    this.mesh.add(obj);

    this._bubbleDiv = div;
    this._bubbleObj = obj;
    this._bubbleTimer = duration;
  }

  _removeBubble() {
    if (this._bubbleObj) {
      this.mesh.remove(this._bubbleObj);
      this._bubbleObj = null;
      this._bubbleDiv = null;
    }
  }

  _updateBubble(dt) {
    if (this._bubbleTimer <= 0) return;
    this._bubbleTimer -= dt;

    if (this._bubbleTimer <= 0.5 && this._bubbleDiv) {
      this._bubbleDiv.classList.add('fade-out');
    }
    if (this._bubbleTimer <= 0) {
      this._removeBubble();
    }
  }

  _updateChatter(dt) {
    this._chatTimer -= dt;
    if (this._chatTimer > 0) return;

    // Reset timer (8–20 seconds)
    this._chatTimer = 8 + Math.random() * 12;

    // Only chatter when not walking
    if (this.state === STATE.WALKING) return;

    const phrases = {
      'Design Lead': [
        'Hmm, this layout needs work...',
        'Love this color palette',
        'Let me try a different approach',
        'Almost there...',
        'Typography matters!',
        'Spacing feels off',
        'This is looking good',
      ],
      'Engineer': [
        'Found the bug!',
        'Need more coffee...',
        'This API is interesting',
        'Refactoring time',
        'Tests are passing!',
        'One more commit...',
        'Stack overflow to the rescue',
      ],
      'Project Manager': [
        'Updating the timeline',
        'Stakeholders want an update',
        'Sprint looks on track',
        'Need to sync with the team',
        'Deadlines approaching...',
        'Let me check the backlog',
        'Priorities shifting again',
      ],
      'Researcher': [
        'Fascinating findings...',
        'The data shows a pattern',
        'Need to verify this',
        'Interesting hypothesis',
        'More samples needed',
        'This paper is relevant',
        'Cross-referencing results',
      ],
      'UX Designer': [
        'User flow needs simplifying',
        'This interaction feels right',
        'Accessibility check...',
        'Prototyping a new idea',
        'Usability test results are in',
        'The journey map looks good',
        'Simplify, simplify...',
      ],
      'Brand Designer': [
        'This typeface needs work...',
        'The logo lockup looks solid',
        'Color system coming together',
        'Packaging concept sketched',
        'Brand voice feels right',
        'Typography pairing works',
        'Visual identity refined',
      ],
    };

    const list = phrases[this.role] || ['Working...'];
    const text = list[Math.floor(Math.random() * list.length)];
    this.showBubble(text, 4);
  }

  addLog(text) {
    const now = new Date();
    const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    this.log.unshift({ time, text });
    if (this.log.length > 20) this.log.pop();
  }
}
