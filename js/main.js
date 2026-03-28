import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { SceneManager } from './scene/SceneManager.js';
import { CameraController } from './scene/CameraController.js';
import { LightingRig } from './scene/LightingRig.js';
import { OfficeLayout } from './office/OfficeLayout.js';
import { AgentManager } from './agents/AgentManager.js';
import { builders as agentBuilders } from './agents/AgentRenderer.js';
import { ChatSystem } from './ai/ChatSystem.js';
import { ScheduleManager } from './agents/ScheduleManager.js';

// ── Init ──

const canvas = document.getElementById('canvas');
const labelOverlay = document.getElementById('label-overlay');

const sm = new SceneManager(canvas, labelOverlay);
const camera = new CameraController(sm, canvas);
const lighting = new LightingRig(sm.scene);
const office = new OfficeLayout(sm.scene);
const agents = new AgentManager(sm.scene, office);
const chat = new ChatSystem(agents);
const schedule = new ScheduleManager(agents);
agents.setScheduleManager(schedule);
agents.setChatSystem(chat);

// Show agent-to-agent messages in chat transcript
chat.onPeerMessage = (agent, text) => {
  addChatMessage(agent.name, text, agent.color, false, agent.id);
};

// Show work output in transcript
agents.onWorkComplete = (agent, data) => {
  addChatMessage(agent.name, `[Saved: ${data.file}] ${data.summary}...`, agent.color, false, agent.id);
};

// Show team sync messages in transcript
agents.onTeamSync = (agent, text) => {
  addChatMessage(agent.name, text, agent.color, false, agent.id);
};

// Command handler — chat triggers office actions
chat.onCommand = (cmd) => {
  if (cmd === 'lounge') agents.callLounge();
  if (cmd === 'meeting') agents.callMeeting();
};

// ── UI wiring ──

const panelEl = document.getElementById('right-panel');
const panelAgentInfo = document.getElementById('panel-agent-info');
const panelName = document.getElementById('panel-name');
const panelRole = document.getElementById('panel-role');
const panelColor = document.getElementById('panel-color');
const panelState = document.getElementById('panel-state');
const panelTask = document.getElementById('panel-task');
const panelLog = document.getElementById('panel-log');
const panelClose = document.getElementById('panel-close');
const panelChatTitle = document.getElementById('panel-chat-title');

const chatToggle = document.getElementById('chat-toggle');
const chatBody = document.getElementById('chat-body');
const panelChatSection = document.getElementById('panel-chat');

// DM elements
const panelAgentStatus = document.getElementById('panel-agent-status');
const panelAgentDm = document.getElementById('panel-agent-dm');
const dmChatBtn = document.getElementById('dm-chat-btn');
const dmInput = document.getElementById('dm-input');
const dmSend = document.getElementById('dm-send');
const dmMessages = document.getElementById('dm-messages');
const dmBody = document.getElementById('dm-body');

// Agent pill clicks
document.querySelectorAll('.agent-pill').forEach(pill => {
  pill.addEventListener('click', () => {
    const id = pill.dataset.agent;
    selectAgent(id);
  });
});

// Close panel
panelClose.addEventListener('click', () => {
  agents.deselectAll();
  panelEl.classList.add('panel-closed');
  panelAgentInfo.classList.add('hidden');
  panelChatSection.classList.remove('hidden');
  closeDmMode();
  stopPreview();
  document.querySelectorAll('.agent-pill').forEach(p => p.classList.remove('active'));
});

// Switch to chat-only mode (deselect agent, show all chat)
function showChatMode() {
  agents.deselectAll();
  panelAgentInfo.classList.add('hidden');
  panelChatSection.classList.remove('hidden');
  stopPreview();
  panelEl.classList.remove('panel-closed');
  renderAllChat();
  chatInput.placeholder = 'Type a message... ( /aria, /all )';
  document.querySelectorAll('.agent-pill').forEach(p => p.classList.remove('active'));
}

// Chat toggle — open panel in chat-only mode
chatToggle.addEventListener('click', () => {
  if (panelEl.classList.contains('panel-closed')) {
    showChatMode();
  } else {
    panelEl.classList.add('panel-closed');
  }
});

// CHAT title click — return to chat mode from agent view
panelChatTitle.addEventListener('click', () => {
  showChatMode();
});

// ── DM Mode ──

let dmAgentId = null;
const dmLogs = {};

function openDmMode() {
  const agent = agents.selected;
  if (!agent) return;
  dmAgentId = agent.id;

  // Switch views
  panelAgentStatus.classList.add('hidden');
  panelAgentDm.classList.remove('hidden');
  dmChatBtn.textContent = 'BACK';

  // Render DM history
  if (!dmLogs[agent.id]) dmLogs[agent.id] = [];
  renderDmLog();
  dmInput.focus();
}

function closeDmMode() {
  dmAgentId = null;
  panelAgentDm.classList.add('hidden');
  panelAgentStatus.classList.remove('hidden');
  dmChatBtn.textContent = 'CHAT';
}

function renderDmLog() {
  if (!dmAgentId) return;
  const log = dmLogs[dmAgentId] || [];
  dmMessages.innerHTML = '';
  for (const entry of log) {
    const msg = document.createElement('div');
    msg.className = `chat-msg${entry.isUser ? ' user' : ''}`;
    const dotColor = entry.isUser ? '#999' : `#${entry.color.toString(16).padStart(6, '0')}`;
    msg.innerHTML = `
      <span class="chat-msg-name"><span class="chat-msg-dot" style="background:${dotColor}"></span>${entry.name}</span>
      <span class="chat-msg-text">${entry.text}</span>
    `;
    dmMessages.appendChild(msg);
  }
  dmBody.scrollTop = dmBody.scrollHeight;
}

function addDmTyping(name) {
  removeDmTyping();
  const msg = document.createElement('div');
  msg.className = 'chat-msg typing';
  msg.id = 'dm-typing-indicator';
  msg.innerHTML = `
    <span class="chat-msg-name"><span class="chat-msg-dot" style="background:var(--text-tertiary)"></span>${name}</span>
    <span class="chat-msg-text"><span class="typing-dots"><span></span><span></span><span></span></span></span>
  `;
  dmMessages.appendChild(msg);
  dmBody.scrollTop = dmBody.scrollHeight;
}

function removeDmTyping() {
  const el = document.getElementById('dm-typing-indicator');
  if (el) el.remove();
}

async function handleDmSend() {
  const text = dmInput.value.trim();
  if (!text || !dmAgentId) return;

  dmInput.value = '';
  dmInput.disabled = true;

  // Add user message
  if (!dmLogs[dmAgentId]) dmLogs[dmAgentId] = [];
  dmLogs[dmAgentId].push({ name: 'Boss', text, color: 0x999999, isUser: true });
  renderDmLog();

  // Show typing indicator
  const agentName = agents.agents.find(a => a.id === dmAgentId)?.name || '...';
  addDmTyping(agentName);

  // Send as DM to specific agent
  const dmText = `/${dmAgentId} ${text}`;
  await chat.send(dmText, (agent, reply) => {
    removeDmTyping();
    dmLogs[agent.id].push({ name: agent.name, text: reply, color: agent.color, isUser: false });
    if (agent.id === dmAgentId) renderDmLog();
    agent.showBubble(reply, 5);
  });

  removeDmTyping();
  dmInput.disabled = false;
  dmInput.focus();
}

dmChatBtn.addEventListener('click', () => {
  if (dmAgentId) closeDmMode();
  else openDmMode();
});
dmSend.addEventListener('click', handleDmSend);
dmInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    handleDmSend();
  }
});

// Prevent canvas stealing focus when DM input focused
dmInput.addEventListener('focus', () => { canvas.style.pointerEvents = 'none'; });
dmInput.addEventListener('blur', () => { canvas.style.pointerEvents = 'auto'; });

// ── Agent 3D Preview ──

const previewCanvas = document.getElementById('agent-preview-canvas');
const previewScene = new THREE.Scene();
previewScene.background = null; // transparent

const previewCamera = new THREE.PerspectiveCamera(50, 1, 0.1, 10);
previewCamera.position.set(0, 1.3, -0.8);

const previewRenderer = new THREE.WebGLRenderer({ canvas: previewCanvas, antialias: true, alpha: true });
previewRenderer.setClearColor(0x000000, 0);
previewRenderer.setPixelRatio(window.devicePixelRatio);

const previewControls = new OrbitControls(previewCamera, previewCanvas);
previewControls.enableZoom = false;
previewControls.enablePan = false;
previewControls.target.set(0, 1.2, 0);
previewControls.update();

// Lighting
const pLight = new THREE.DirectionalLight(0xffffff, 1.2);
pLight.position.set(1, 2, 2);
previewScene.add(pLight);
previewScene.add(new THREE.AmbientLight(0xffffff, 0.6));

let previewMesh = null;
let previewAnimId = null;

function showAgentPreview(agent) {
  // Clear previous
  if (previewMesh) {
    previewScene.remove(previewMesh);
    previewMesh.traverse(c => { if (c.geometry) c.geometry.dispose(); });
    previewMesh = null;
  }
  if (previewAnimId) cancelAnimationFrame(previewAnimId);

  // Build a fresh mesh for preview
  const animal = agent.animal || 'fox';
  const group = new THREE.Group();
  const builder = agentBuilders[animal] || agentBuilders.fox;
  builder(group, agent.color);
  group.scale.set(1.3, 1.3, 1.3);
  previewScene.add(group);
  previewMesh = group;

  // Camera in front of face (snout is at -Z, so camera at -Z looks at face)
  previewCamera.position.set(0, 1.3, -0.8);
  previewControls.target.set(0, 1.2, 0);
  previewControls.update();

  // Size the renderer
  const rect = previewCanvas.parentElement.getBoundingClientRect();
  const w = rect.width || 240;
  const h = 160;
  previewRenderer.setSize(w, h);
  previewCamera.aspect = w / h;
  previewCamera.updateProjectionMatrix();

  // Animate
  function animatePreview() {
    previewAnimId = requestAnimationFrame(animatePreview);
    previewControls.update();
    previewRenderer.render(previewScene, previewCamera);
  }
  animatePreview();
}

function stopPreview() {
  if (previewAnimId) {
    cancelAnimationFrame(previewAnimId);
    previewAnimId = null;
  }
  if (previewMesh) {
    previewScene.remove(previewMesh);
    previewMesh.traverse(c => { if (c.geometry) c.geometry.dispose(); });
    previewMesh = null;
  }
}

// Call Meeting button
const meetingBtn = document.getElementById('call-meeting-btn');
meetingBtn.addEventListener('click', () => {
  agents.callMeeting();
});

// ── Chat System UI ──

const chatMessages = document.getElementById('chat-messages');
const chatInput = document.getElementById('chat-input');
const chatSend = document.getElementById('chat-send');
const transcriptIndicator = document.getElementById('transcript-indicator');

// Per-agent chat logs + global log
const chatLogs = {};
agents.agents.forEach(a => { chatLogs[a.id] = []; });
const allChatLog = [];

function addChatMessage(name, text, color, isUser = false, agentId = null) {
  const entry = { name, text, color, isUser };

  // Always add to global log
  allChatLog.push(entry);

  if (agentId) {
    if (!chatLogs[agentId]) chatLogs[agentId] = [];
    chatLogs[agentId].push(entry);
  } else {
    for (const a of agents.agents) {
      chatLogs[a.id].push(entry);
    }
  }

  // Re-render current view
  const selected = agents.selected;
  if (selected && (agentId === selected.id || !agentId)) {
    renderChatLog(chatLogs[selected.id]);
  } else if (!selected) {
    renderChatLog(allChatLog);
  }
}

function renderChatLog(log) {
  chatMessages.innerHTML = '';
  for (const entry of log) {
    chatMessages.appendChild(buildMsgEl(entry));
  }
  chatBody.scrollTop = chatBody.scrollHeight;
}

function renderAllChat() {
  renderChatLog(allChatLog);
}

function buildMsgEl(entry) {
  const msg = document.createElement('div');
  msg.className = `chat-msg${entry.isUser ? ' user' : ''}`;
  const dotColor = entry.isUser ? '#999' : `#${entry.color.toString(16).padStart(6, '0')}`;
  msg.innerHTML = `
    <span class="chat-msg-name"><span class="chat-msg-dot" style="background:${dotColor}"></span>${entry.name}</span>
    <span class="chat-msg-text">${entry.text}</span>
  `;
  return msg;
}

function addTypingIndicator(agentName) {
  removeTypingIndicator();
  const msg = document.createElement('div');
  msg.className = 'chat-msg typing';
  msg.id = 'typing-indicator';
  msg.innerHTML = `
    <span class="chat-msg-name"><span class="chat-msg-dot" style="background:var(--text-tertiary)"></span>${agentName}</span>
    <span class="chat-msg-text"><span class="typing-dots"><span></span><span></span><span></span></span></span>
  `;
  chatMessages.appendChild(msg);
  chatBody.scrollTop = chatBody.scrollHeight;
}

function removeTypingIndicator() {
  const el = document.getElementById('typing-indicator');
  if (el) el.remove();
}

// Detect action commands directly
function checkActionCommand(text) {
  const lower = text.toLowerCase();
  if (lower.includes('라운지') && (lower.includes('모이') || lower.includes('모여') || lower.includes('가자') || lower.includes('집합'))) {
    agents.callLounge();
    return true;
  }
  if ((lower.includes('회의') || lower.includes('미팅') || lower.includes('meeting')) && (lower.includes('하자') || lower.includes('시작') || lower.includes('모이') || lower.includes('모여') || lower.includes('집합') || lower.includes('call'))) {
    agents.callMeeting();
    return true;
  }
  return false;
}

// ── Global chat send ──

async function handleSend() {
  const text = chatInput.value.trim();
  if (!text) return;

  chatInput.value = '';
  chatInput.disabled = true;

  const { target } = chat.parseInput(text);
  const targetId = (target && target !== 'all') ? target : null;

  addChatMessage('Boss', text, 0x999999, true, targetId);
  checkActionCommand(text);

  transcriptIndicator.classList.add('active');

  const respondingName = target === 'all' ? 'Everyone'
    : target ? agents.agents.find(a => a.id === target)?.name || '...'
    : '...';

  addTypingIndicator(respondingName);

  await chat.send(text, (agent, reply) => {
    removeTypingIndicator();
    addChatMessage(agent.name, reply, agent.color, false, agent.id);
    agent.showBubble(reply, 5);

    if (target === 'all') {
      const idx = agents.agents.indexOf(agent);
      if (idx < agents.agents.length - 1) {
        addTypingIndicator(agents.agents[idx + 1].name);
      }
    }
  });

  removeTypingIndicator();
  chatInput.disabled = false;
  chatInput.focus();

  setTimeout(() => {
    transcriptIndicator.classList.remove('active');
  }, 3000);
}

chatSend.addEventListener('click', handleSend);
chatInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    handleSend();
  }
});

chatInput.addEventListener('focus', () => { canvas.style.pointerEvents = 'none'; });
chatInput.addEventListener('blur', () => { canvas.style.pointerEvents = 'auto'; });

// Prevent context menu on canvas
canvas.addEventListener('contextmenu', e => e.preventDefault());

// ── Raycast: click agent mesh to select ──
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

canvas.addEventListener('pointerdown', (e) => {
  // Only left click, ignore if chat input is focused
  if (e.button !== 0) return;
  if (document.activeElement === dmInput || document.activeElement === chatInput) return;

  const rect = canvas.getBoundingClientRect();
  pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

  raycaster.setFromCamera(pointer, sm.camera);

  // Collect all agent meshes
  const meshes = agents.agents.map(a => a.mesh);
  const hits = raycaster.intersectObjects(meshes, true);

  if (hits.length > 0) {
    // Walk up to find which agent group was hit
    let obj = hits[0].object;
    while (obj.parent && !agents.agents.some(a => a.mesh === obj)) {
      obj = obj.parent;
    }
    const agent = agents.agents.find(a => a.mesh === obj);
    if (agent) selectAgent(agent.id);
  }
});

function selectAgent(id) {
  const agent = agents.selectAgent(id);
  if (!agent) return;

  // Open panel + show agent info, reset DM mode
  panelEl.classList.remove('panel-closed');
  panelAgentInfo.classList.remove('hidden');
  panelChatSection.classList.add('hidden');
  panelAgentStatus.classList.remove('hidden');
  panelAgentDm.classList.add('hidden');
  dmAgentId = null;
  dmChatBtn.textContent = 'CHAT';
  panelName.textContent = agent.name;
  panelRole.textContent = agent.role;
  panelColor.style.background = `#${agent.color.toString(16).padStart(6, '0')}`;

  // Show 3D preview
  showAgentPreview(agent);

  // Highlight pill
  document.querySelectorAll('.agent-pill').forEach(p => {
    p.classList.toggle('active', p.dataset.agent === id);
  });

  // Pan camera to agent
  camera.panTo(agent.mesh.position.x, agent.mesh.position.z);
}

function updatePanel() {
  const agent = agents.selected;
  if (!agent) return;

  panelState.textContent = agent.state;
  panelTask.textContent = agent.task;

  // Update log
  panelLog.innerHTML = agent.log
    .slice(0, 10)
    .map(l => `<li><time>${l.time}</time><span>${l.text}</span></li>`)
    .join('');
}

// Update pill dots — active glow when agent is not idle
function updatePillStates() {
  for (const agent of agents.agents) {
    const pill = document.querySelector(`.agent-pill[data-agent="${agent.id}"]`);
    if (!pill) continue;
    const dot = pill.querySelector('.pill-dot');
    const isActive = agent.state !== 'Idle';
    dot.classList.toggle('dot-on', isActive);
  }
}

// ── Simulated clock ──
let simMinutes = 9 * 60; // Start at 09:00
const clockEl = document.getElementById('clock');
const dayEl = document.getElementById('day');
let simDay = 1;

function updateClock(dt) {
  simMinutes += dt * 10; // 1 real second = 10 sim minutes
  if (simMinutes >= 24 * 60) {
    simMinutes -= 24 * 60;
    simDay++;
    dayEl.textContent = `Day ${simDay}`;
  }
  const h = Math.floor(simMinutes / 60) % 24;
  const m = Math.floor(simMinutes % 60);
  clockEl.textContent = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

// ── Schedule UI ──

const schedPanel = document.getElementById('schedule-panel');
const schedToggle = document.getElementById('schedule-toggle');
const schedCloseBtn = document.getElementById('schedule-close');
const schedForm = document.getElementById('schedule-form');
const schedList = document.getElementById('schedule-list');

schedToggle.addEventListener('click', () => {
  schedPanel.classList.toggle('schedule-closed');
});

schedCloseBtn.addEventListener('click', () => {
  schedPanel.classList.add('schedule-closed');
});

schedForm.addEventListener('submit', (e) => {
  e.preventDefault();

  const timeStr = document.getElementById('sched-time').value.trim();
  const time = ScheduleManager.parseTime(timeStr);
  if (time === null) return;

  const checkedAgents = [...document.querySelectorAll('#sched-agents input:checked')].map(c => c.value);
  if (checkedAgents.length === 0) return;

  const location = document.querySelector('#sched-location input:checked')?.value || 'conference';
  const label = document.getElementById('sched-label').value.trim() || 'Meeting';

  schedule.addEvent({
    time,
    agents: checkedAgents,
    location,
    duration: 25,
    label,
  });

  // Reset form
  document.getElementById('sched-time').value = '';
  document.getElementById('sched-label').value = '';
  document.querySelectorAll('#sched-agents input').forEach(c => c.checked = false);

  renderScheduleList();
});

function renderScheduleList() {
  const events = schedule.events;
  schedList.innerHTML = events.map(evt => {
    const timeStr = ScheduleManager.formatTime(evt.time);
    const agentNames = evt.agents.map(id => {
      const a = agents.agents.find(a => a.id === id);
      return a ? a.name : id;
    }).join(', ');
    const locLabel = evt.location === 'conference' ? 'Meeting Room' : evt.location === 'lounge' ? 'Lounge' : 'Desk';
    return `
      <div class="sched-event${evt.done ? ' done' : ''}" data-id="${evt.id}">
        <span class="sched-event-time">${timeStr}</span>
        <div class="sched-event-info">
          <span class="sched-event-label">${evt.label}</span>
          <span class="sched-event-agents">${agentNames}</span>
          <span class="sched-event-location">${locLabel}</span>
        </div>
        <button class="sched-event-remove" data-id="${evt.id}">&times;</button>
      </div>
    `;
  }).join('');

  // Remove buttons
  schedList.querySelectorAll('.sched-event-remove').forEach(btn => {
    btn.addEventListener('click', () => {
      schedule.removeEvent(btn.dataset.id);
      renderScheduleList();
    });
  });
}

// ── Animation loop ──

function loop() {
  requestAnimationFrame(loop);
  const dt = sm.getDelta();

  camera.update();
  agents.updateSimTime(simMinutes);
  agents.update(dt);
  schedule.update(simMinutes);
  updatePanel();
  updatePillStates();
  updateClock(dt);

  // Refresh schedule list periodically (every ~2s)
  if (Math.floor(performance.now() / 2000) !== Math.floor((performance.now() - 16) / 2000)) {
    renderScheduleList();
  }

  // Sync meeting button state
  if (agents.isMeetingActive) {
    meetingBtn.textContent = 'MEETING IN PROGRESS';
    meetingBtn.classList.add('meeting-active');
  } else {
    meetingBtn.textContent = 'CALL MEETING';
    meetingBtn.classList.remove('meeting-active');
  }

  sm.render();
}

loop();
