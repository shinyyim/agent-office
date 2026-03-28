import * as THREE from 'three';

// ── Helpers (matching zoo_office style) ──
const M = (c, r = 0.8) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: 0 });
const S = (r, s = 16) => new THREE.SphereGeometry(r, s, s);
const C = (rt, rb, h, s = 16) => new THREE.CylinderGeometry(rt, rb, h, s);
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const Co = (r, h, s = 8) => new THREE.ConeGeometry(r, h, s);
const T = (r, t, rs = 16, ts = 6) => new THREE.TorusGeometry(r, t, ts, rs);

function mesh(geo, mat) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  return m;
}

// Shared materials
const eyeWhiteMat = M(0xFAF9F6, 0.6);
const irisDarkMat = M(0x1a1a1a, 0.5);
const specMat = M(0xffffff, 0.4);
const glassMat = M(0x3a3a3a, 0.4);

// ── Selection ring ──
function addRing(group, agentColor) {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.22, 0.27, 32),
    new THREE.MeshBasicMaterial({ color: agentColor, transparent: true, opacity: 0, side: THREE.DoubleSide })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.01;
  group.add(ring);
  return ring;
}

// ── Shared: detailed eyes ──
function addDetailedEyes(g, eyeY, eyeZ, spacing, irisColor, opts = {}) {
  const { socketRing = false, socketMat = null, slitPupil = false, eyeSize = 0.04 } = opts;
  for (const s of [-1, 1]) {
    // Socket ring
    if (socketRing && socketMat) {
      const ring = mesh(T(eyeSize + 0.005, 0.008, 12, 16), socketMat);
      ring.position.set(s * spacing, eyeY, eyeZ - 0.005);
      ring.rotation.x = Math.PI / 2 - 0.05; g.add(ring);
    }
    // White
    const w = mesh(S(eyeSize, 12), eyeWhiteMat);
    w.position.set(s * spacing, eyeY, eyeZ); g.add(w);
    // Iris
    const ir = mesh(S(eyeSize * 0.55, 10), M(irisColor, 0.6));
    ir.position.set(s * spacing, eyeY, eyeZ - 0.03); g.add(ir);
    // Pupil
    const p = mesh(S(eyeSize * 0.3, 8), irisDarkMat);
    if (slitPupil) p.scale.set(0.5, 1.3, 1);
    p.position.set(s * spacing, eyeY, eyeZ - 0.038); g.add(p);
    // Specular highlight
    const sp = mesh(S(0.005, 6), specMat);
    sp.position.set(s * spacing + s * 0.01, eyeY + 0.01, eyeZ - 0.042); g.add(sp);
  }
}

// ── Shared: glasses ──
function addGlasses(g, eyeY, eyeZ, spacing, ringR = 0.048) {
  // Lens rings
  for (const s of [-1, 1]) {
    const lens = mesh(T(ringR, 0.005, 8, 20), glassMat);
    lens.position.set(s * spacing, eyeY, eyeZ);
    lens.rotation.x = Math.PI / 2; g.add(lens);
  }
  // Bridge
  const bridge = mesh(C(0.004, 0.004, spacing * 2 - ringR * 1.5, 6), glassMat);
  bridge.position.set(0, eyeY, eyeZ);
  bridge.rotation.z = Math.PI / 2; g.add(bridge);
  // Temple arms
  for (const s of [-1, 1]) {
    const arm = mesh(C(0.003, 0.003, 0.12, 6), glassMat);
    arm.position.set(s * (spacing + ringR * 0.8), eyeY, eyeZ + 0.06);
    arm.rotation.x = 0.15; arm.rotation.y = s * 0.4; g.add(arm);
  }
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// FOX — Aria — Design Lead
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
function buildFox(g, agentColor) {
  const fur = M(0xD4754A);
  const furDark = M(0xA85A3A);
  const furLight = M(0xF0C8A0, 0.7);
  const belly = M(0xF0E0D0, 0.75);
  const blazer = M(agentColor, 0.75);

  // Body
  const body = mesh(C(0.11, 0.13, 0.32, 16), fur);
  body.position.y = 0.6; g.add(body);
  // Blazer
  const jacketM = mesh(C(0.12, 0.14, 0.28, 16), blazer);
  jacketM.position.y = 0.6; g.add(jacketM);
  // Belly visible
  const bellyM = mesh(C(0.085, 0.1, 0.2, 16), belly);
  bellyM.position.set(0, 0.6, -0.03); g.add(bellyM);
  // Neck
  const neckM = mesh(C(0.06, 0.07, 0.1, 10), fur);
  neckM.position.set(0, 0.81, 0); g.add(neckM);
  // Collar V
  const collarV = mesh(Co(0.02, 0.05, 3), belly);
  collarV.position.set(0, 0.77, -0.1); collarV.rotation.x = Math.PI; g.add(collarV);
  // Lapels
  for (const s of [-1, 1]) {
    const lapel = mesh(B(0.03, 0.08, 0.02), blazer);
    lapel.position.set(s * 0.04, 0.72, -0.1); lapel.rotation.z = s * 0.2; g.add(lapel);
  }

  // Head
  const head = mesh(S(0.17, 20), fur);
  head.position.y = 0.9; g.add(head);
  // Snout
  const snout = mesh(S(0.06, 12), furLight);
  snout.position.set(0, 0.85, -0.15); snout.scale.set(0.8, 0.6, 1.0); g.add(snout);
  // Nose
  const nose = mesh(S(0.016, 8), M(0x1a1a1a, 0.5));
  nose.position.set(0, 0.87, -0.21); g.add(nose);
  // Mouth
  for (const s of [-1, 1]) {
    const ml = mesh(C(0.002, 0.002, 0.02, 4), M(0x5a3a2a, 0.7));
    ml.position.set(s * 0.01, 0.825, -0.18); ml.rotation.z = Math.PI / 2; ml.rotation.y = s * 0.3; g.add(ml);
  }

  // Ears
  for (const s of [-1, 1]) {
    const ear = mesh(Co(0.04, 0.12, 3), fur);
    ear.position.set(s * 0.09, 1.1, 0.0); ear.rotation.z = s * -0.15; g.add(ear);
    const earIn = mesh(Co(0.022, 0.08, 3), M(0xF0B090));
    earIn.position.set(s * 0.09, 1.09, -0.01); earIn.rotation.z = s * -0.15; g.add(earIn);
  }

  // Eyes
  addDetailedEyes(g, 0.91, -0.155, 0.06, 0xC4903A, { eyeSize: 0.035 });
  addGlasses(g, 0.91, -0.185, 0.06, 0.042);

  // Eyebrows
  for (const s of [-1, 1]) {
    const brow = mesh(B(0.035, 0.01, 0.015), furDark);
    brow.position.set(s * 0.06, 0.95, -0.155); brow.rotation.z = s * 0.12; g.add(brow);
  }

  // Arms — reaching forward for typing
  const leftArm = mesh(C(0.025, 0.02, 0.2, 8), fur);
  leftArm.position.set(-0.15, 0.62, -0.08); leftArm.rotation.x = -0.7; g.add(leftArm);
  const rightArm = mesh(C(0.025, 0.02, 0.2, 8), fur);
  rightArm.position.set(0.15, 0.62, -0.08); rightArm.rotation.x = -0.7; g.add(rightArm);
  // Sleeves
  const slL = mesh(C(0.035, 0.03, 0.07, 8), blazer);
  slL.position.set(-0.15, 0.68, -0.04); slL.rotation.x = -0.4; g.add(slL);
  const slR = mesh(C(0.035, 0.03, 0.07, 8), blazer);
  slR.position.set(0.15, 0.68, -0.04); slR.rotation.x = -0.4; g.add(slR);
  // Hands
  const handL = mesh(S(0.02, 8), furLight);
  handL.position.set(-0.15, 0.56, -0.18); g.add(handL);
  const handR = mesh(S(0.02, 8), furLight);
  handR.position.set(0.15, 0.56, -0.18); g.add(handR);

  // Tail
  const tail = mesh(T(0.08, 0.028, 8, 16, Math.PI * 0.6), fur);
  tail.position.set(0.1, 0.5, 0.18); tail.rotation.y = Math.PI / 2; tail.rotation.x = -0.3; g.add(tail);
  const tailTip = mesh(S(0.032, 8), furLight);
  tailTip.position.set(0.16, 0.56, 0.12); g.add(tailTip);

  // Feet
  for (const s of [-1, 1]) {
    const foot = mesh(B(0.04, 0.02, 0.06), M(0x2a2a2a, 0.7));
    foot.position.set(s * 0.06, 0.01, -0.02); g.add(foot);
  }

  return { head, body, leftArm, rightArm };
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BEAR — Ben — Engineer
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
function buildBear(g, agentColor) {
  const fur = M(0x8B7355);
  const furLight = M(0xC4A88A, 0.75);
  const blazer = M(0x3a3a3a, 0.75);
  const shirt = M(agentColor, 0.8);

  // Body — stocky
  const body = mesh(C(0.14, 0.16, 0.34, 16), fur);
  body.position.y = 0.6; g.add(body);
  // Shirt
  const shirtM = mesh(C(0.135, 0.15, 0.28, 16), shirt);
  shirtM.position.y = 0.6; g.add(shirtM);
  // Blazer panels
  const blazerL = mesh(B(0.085, 0.3, 0.12), blazer);
  blazerL.position.set(-0.055, 0.6, -0.02); g.add(blazerL);
  const blazerR = mesh(B(0.085, 0.3, 0.12), blazer);
  blazerR.position.set(0.055, 0.6, -0.02); g.add(blazerR);
  const blazerBack = mesh(B(0.2, 0.3, 0.04), blazer);
  blazerBack.position.set(0, 0.6, 0.07); g.add(blazerBack);
  // Lapels
  for (const s of [-1, 1]) {
    const lapel = mesh(B(0.03, 0.1, 0.02), blazer);
    lapel.position.set(s * 0.05, 0.72, -0.1); lapel.rotation.z = s * 0.2; g.add(lapel);
  }
  // Collar
  const collarL = mesh(B(0.04, 0.04, 0.03), M(0x444444, 0.75));
  collarL.position.set(-0.03, 0.78, -0.08); collarL.rotation.z = 0.25; g.add(collarL);
  const collarR = mesh(B(0.04, 0.04, 0.03), M(0x444444, 0.75));
  collarR.position.set(0.03, 0.78, -0.08); collarR.rotation.z = -0.25; g.add(collarR);
  // Shirt V
  const shirtV = mesh(Co(0.02, 0.06, 3), shirt);
  shirtV.position.set(0, 0.74, -0.1); shirtV.rotation.x = Math.PI; g.add(shirtV);
  // Neck
  const neckM = mesh(C(0.08, 0.09, 0.1, 10), fur);
  neckM.position.set(0, 0.82, 0); g.add(neckM);

  // Head — BIG
  const head = mesh(S(0.2, 20), fur);
  head.position.y = 0.95; g.add(head);
  // Ears
  for (const s of [-1, 1]) {
    const ear = mesh(S(0.06, 10), fur);
    ear.position.set(s * 0.15, 1.13, 0.02); ear.scale.z = 0.6; g.add(ear);
    const earIn = mesh(S(0.035, 8), furLight);
    earIn.position.set(s * 0.15, 1.13, -0.005); earIn.scale.z = 0.5; g.add(earIn);
  }
  // Snout
  const snout = mesh(S(0.07, 12), furLight);
  snout.position.set(0, 0.89, -0.17); snout.scale.set(1.1, 0.7, 0.65); g.add(snout);
  const nose = mesh(S(0.022, 8), M(0x2a2a2a, 0.5));
  nose.position.set(0, 0.91, -0.22); g.add(nose);
  // Mouth
  const mouthLine = mesh(C(0.003, 0.003, 0.03, 4), M(0x5a4a3a, 0.7));
  mouthLine.position.set(0, 0.86, -0.2); mouthLine.rotation.z = Math.PI / 2; g.add(mouthLine);

  // Eyes
  addDetailedEyes(g, 0.97, -0.17, 0.065, 0x3a2a1a, { eyeSize: 0.028 });
  // Glasses
  addGlasses(g, 0.97, -0.2, 0.065, 0.035);
  // Eyebrows
  for (const s of [-1, 1]) {
    const brow = mesh(B(0.035, 0.01, 0.015), fur);
    brow.position.set(s * 0.065, 1.01, -0.17); brow.rotation.z = s * 0.12; g.add(brow);
  }

  // Arms — thick, reaching forward
  const leftArm = mesh(C(0.035, 0.028, 0.2, 8), fur);
  leftArm.position.set(-0.18, 0.62, -0.06); leftArm.rotation.x = -0.65; g.add(leftArm);
  const rightArm = mesh(C(0.035, 0.028, 0.2, 8), fur);
  rightArm.position.set(0.18, 0.62, -0.06); rightArm.rotation.x = -0.65; g.add(rightArm);
  // Blazer sleeves
  const slvL = mesh(C(0.045, 0.04, 0.1, 8), blazer);
  slvL.position.set(-0.18, 0.68, -0.02); slvL.rotation.x = -0.35; g.add(slvL);
  const slvR = mesh(C(0.045, 0.04, 0.1, 8), blazer);
  slvR.position.set(0.18, 0.68, -0.02); slvR.rotation.x = -0.35; g.add(slvR);
  // Paws
  const pawL = mesh(S(0.03, 8), fur); pawL.position.set(-0.18, 0.54, -0.17); g.add(pawL);
  const pawR = mesh(S(0.03, 8), fur); pawR.position.set(0.18, 0.54, -0.17); g.add(pawR);

  // Feet
  for (const s of [-1, 1]) {
    const foot = mesh(B(0.05, 0.02, 0.07), fur);
    foot.position.set(s * 0.07, 0.01, -0.01); g.add(foot);
  }

  return { head, body, leftArm, rightArm };
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// CAT — Clara — Project Manager
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
function buildCat(g, agentColor) {
  const fur = M(0xE8E0D4);
  const furPink = M(0xD4917A);
  const furInner = M(0xE8B0A0, 0.75);
  const blouse = M(agentColor, 0.8);

  // Body
  const body = mesh(C(0.09, 0.1, 0.3, 16), fur);
  body.position.y = 0.6; g.add(body);
  // Blouse
  const blouseM = mesh(C(0.115, 0.12, 0.26, 16), blouse);
  blouseM.position.y = 0.6; g.add(blouseM);
  // Collar
  for (const s of [-1, 1]) {
    const col = mesh(B(0.04, 0.05, 0.02), blouse);
    col.position.set(s * 0.03, 0.78, -0.08); col.rotation.z = s * 0.3; col.rotation.x = -0.2; g.add(col);
  }
  // Collar V
  const collarV = mesh(Co(0.025, 0.06, 3), fur);
  collarV.position.set(0, 0.77, -0.1); collarV.rotation.x = Math.PI; g.add(collarV);
  // Neck
  const neckM = mesh(C(0.055, 0.065, 0.08, 10), fur);
  neckM.position.set(0, 0.8, 0); g.add(neckM);

  // Head
  const head = mesh(S(0.16, 20), fur);
  head.position.y = 0.88; g.add(head);
  // Cheek fluff
  const cheekL = mesh(S(0.06, 10), fur);
  cheekL.position.set(-0.12, 0.83, -0.06); g.add(cheekL);
  const cheekR = mesh(S(0.06, 10), fur);
  cheekR.position.set(0.12, 0.83, -0.06); g.add(cheekR);

  // Ears
  for (const s of [-1, 1]) {
    const ear = mesh(Co(0.04, 0.11, 3), fur);
    ear.position.set(s * 0.08, 1.05, 0.01); ear.rotation.z = s * -0.12; g.add(ear);
    const inner = mesh(Co(0.022, 0.07, 3), furInner);
    inner.position.set(s * 0.08, 1.03, 0.0); inner.rotation.z = s * -0.12; g.add(inner);
  }

  // Eyes — cat slit pupils
  addDetailedEyes(g, 0.9, -0.14, 0.055, 0x5a7a5a, { slitPupil: true, eyeSize: 0.032 });
  // Nose
  const nose = mesh(Co(0.012, 0.015, 3), M(0xD4908A, 0.7));
  nose.position.set(0, 0.85, -0.17); nose.rotation.x = Math.PI; g.add(nose);
  // Mouth
  for (const s of [-1, 1]) {
    const ml = mesh(C(0.003, 0.003, 0.025, 6), M(0xC0A0A0, 0.7));
    ml.position.set(s * 0.01, 0.828, -0.165); ml.rotation.z = Math.PI / 2; ml.rotation.y = s * 0.4; g.add(ml);
  }
  // Whiskers
  const whiskerMat = M(0xD0CCC4, 0.6);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const w = mesh(C(0.0015, 0.0015, 0.1, 4), whiskerMat);
      w.position.set(s * 0.07, 0.84 + (i - 0.9) * 0.02, -0.14);
      w.rotation.z = Math.PI / 2 + s * (0.1 + i * 0.08);
      w.rotation.y = s * 0.3; g.add(w);
    }
  }

  // Tail
  const tail = mesh(T(0.1, 0.018, 8, 16, Math.PI * 0.8), fur);
  tail.position.set(0.12, 0.55, 0.2); tail.rotation.y = Math.PI / 2; tail.rotation.x = -0.3; g.add(tail);
  const tailTip = mesh(S(0.025, 8), M(0xD8D0C4));
  tailTip.position.set(0.2, 0.62, 0.15); g.add(tailTip);

  // Arms
  const leftArm = mesh(C(0.02, 0.018, 0.18, 8), fur);
  leftArm.position.set(-0.13, 0.62, -0.06); leftArm.rotation.x = -0.65; g.add(leftArm);
  const rightArm = mesh(C(0.02, 0.018, 0.18, 8), fur);
  rightArm.position.set(0.13, 0.62, -0.06); rightArm.rotation.x = -0.65; g.add(rightArm);
  // Sleeves
  const slL = mesh(C(0.03, 0.025, 0.06, 8), blouse);
  slL.position.set(-0.13, 0.68, -0.03); slL.rotation.x = -0.4; g.add(slL);
  const slR = mesh(C(0.03, 0.025, 0.06, 8), blouse);
  slR.position.set(0.13, 0.68, -0.03); slR.rotation.x = -0.4; g.add(slR);
  // Paws
  const pawL = mesh(S(0.019, 8), fur); pawL.position.set(-0.13, 0.55, -0.16); g.add(pawL);
  const pawR = mesh(S(0.019, 8), fur); pawR.position.set(0.13, 0.55, -0.16); g.add(pawR);

  // Feet
  for (const s of [-1, 1]) {
    const foot = mesh(B(0.035, 0.015, 0.05), fur);
    foot.position.set(s * 0.05, 0.01, -0.01); g.add(foot);
  }

  return { head, body, leftArm, rightArm };
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// OWL — Dave — Researcher
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
function buildOwl(g, agentColor) {
  const fur = M(0x5B7FA5);
  const furDark = M(0x3a4a5a);
  const furLight = M(0x7a9ab8);
  const belly = M(0xC8D0D8, 0.75);

  // Body
  const body = mesh(C(0.11, 0.13, 0.32, 16), fur);
  body.position.y = 0.6; g.add(body);
  // Belly/shirt
  const bellyM = mesh(C(0.095, 0.11, 0.26, 16), belly);
  bellyM.position.set(0, 0.6, -0.03); g.add(bellyM);
  // Vest
  const vestL = mesh(B(0.07, 0.28, 0.1), M(agentColor));
  vestL.position.set(-0.06, 0.6, -0.01); g.add(vestL);
  const vestR = mesh(B(0.07, 0.28, 0.1), M(agentColor));
  vestR.position.set(0.06, 0.6, -0.01); g.add(vestR);
  const vestBack = mesh(B(0.16, 0.28, 0.04), M(agentColor));
  vestBack.position.set(0, 0.6, 0.06); g.add(vestBack);

  // Neck
  const neckM = mesh(C(0.065, 0.075, 0.08, 10), fur);
  neckM.position.set(0, 0.8, 0); g.add(neckM);

  // Head
  const head = mesh(S(0.18, 20), fur);
  head.position.y = 0.9; g.add(head);
  // Facial disc
  const disc = mesh(C(0.14, 0.14, 0.03, 20), belly);
  disc.position.set(0, 0.88, -0.16); disc.rotation.x = Math.PI / 2; g.add(disc);

  // Eyes — big owl eyes with socket rings
  addDetailedEyes(g, 0.9, -0.17, 0.065, 0xC4903A, {
    socketRing: true, socketMat: furDark, eyeSize: 0.04
  });
  // Glasses
  addGlasses(g, 0.9, -0.2, 0.065, 0.048);

  // Beak
  const beakMat = M(0xD4A840, 0.65);
  const beakTop = mesh(Co(0.02, 0.06, 4), beakMat);
  beakTop.position.set(0, 0.86, -0.22); beakTop.rotation.x = Math.PI / 2 + 0.15; g.add(beakTop);
  const beakBot = mesh(Co(0.014, 0.03, 4), beakMat);
  beakBot.position.set(0, 0.845, -0.2); beakBot.rotation.x = Math.PI / 2 - 0.1; g.add(beakBot);

  // Ear tufts
  for (const s of [-1, 1]) {
    const tuft = mesh(Co(0.028, 0.1, 4), fur);
    tuft.position.set(s * 0.1, 1.08, -0.02); tuft.rotation.z = s * -0.2; g.add(tuft);
    const tuftIn = mesh(Co(0.015, 0.07, 4), furLight);
    tuftIn.position.set(s * 0.1, 1.07, -0.03); tuftIn.rotation.z = s * -0.2; g.add(tuftIn);
  }
  // Eyebrows
  for (const s of [-1, 1]) {
    const brow = mesh(B(0.04, 0.012, 0.02), furDark);
    brow.position.set(s * 0.065, 0.95, -0.17); brow.rotation.z = s * 0.15; g.add(brow);
  }

  // Arms — typing
  const leftArm = mesh(C(0.025, 0.02, 0.2, 8), fur);
  leftArm.position.set(-0.15, 0.62, -0.08); leftArm.rotation.x = -0.7; g.add(leftArm);
  const rightArm = mesh(C(0.025, 0.02, 0.2, 8), fur);
  rightArm.position.set(0.15, 0.62, -0.08); rightArm.rotation.x = -0.7; g.add(rightArm);
  // Hands
  const handL = mesh(S(0.022, 8), furLight);
  handL.position.set(-0.15, 0.56, -0.18); g.add(handL);
  const handR = mesh(S(0.022, 8), furLight);
  handR.position.set(0.15, 0.56, -0.18); g.add(handR);

  // Feet
  for (const s of [-1, 1]) {
    const foot = mesh(B(0.04, 0.02, 0.06), M(0xD4A840, 0.7));
    foot.position.set(s * 0.06, 0.01, -0.02); g.add(foot);
  }

  return { head, body, leftArm, rightArm };
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// RABBIT — Elena — UX Designer
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
function buildRabbit(g, agentColor) {
  const fur = M(0xF0E8E0);
  const furPink = M(0xF0C0B0, 0.75);
  const sweater = M(agentColor, 0.85);

  // Body
  const body = mesh(C(0.09, 0.1, 0.3, 16), fur);
  body.position.y = 0.6; g.add(body);
  // Sweater
  const sweaterM = mesh(C(0.1, 0.11, 0.28, 16), sweater);
  sweaterM.position.y = 0.6; g.add(sweaterM);
  // Sweater neckline
  const neck = mesh(C(0.06, 0.065, 0.04, 12), sweater);
  neck.position.set(0, 0.78, 0); g.add(neck);

  // Head
  const head = mesh(S(0.15, 20), fur);
  head.position.y = 0.87; g.add(head);
  // Cheeks
  for (const s of [-1, 1]) {
    const cheek = mesh(S(0.05, 10), fur);
    cheek.position.set(s * 0.1, 0.82, -0.06); g.add(cheek);
  }

  // Long ears!
  for (const s of [-1, 1]) {
    const ear = mesh(C(0.03, 0.025, 0.22, 8), fur);
    ear.position.set(s * 0.06, 1.16, 0.02); ear.rotation.z = s * -0.1; g.add(ear);
    const earIn = mesh(C(0.018, 0.015, 0.2, 8), furPink);
    earIn.position.set(s * 0.06, 1.15, 0.01); earIn.rotation.z = s * -0.1; g.add(earIn);
    const tip = mesh(S(0.028, 8), fur);
    tip.position.set(s * 0.06, 1.28, 0.02); g.add(tip);
  }

  // Eyes
  addDetailedEyes(g, 0.89, -0.13, 0.05, 0xBB5566, { eyeSize: 0.035 });
  // Nose
  const nose = mesh(S(0.012, 8), M(0xE0A0A0, 0.7));
  nose.position.set(0, 0.85, -0.155); g.add(nose);
  // Buck teeth
  for (const s of [-1, 1]) {
    const tooth = mesh(B(0.012, 0.025, 0.008), M(0xFAFAFA, 0.5));
    tooth.position.set(s * 0.008, 0.83, -0.15); g.add(tooth);
  }
  // Whiskers
  for (const s of [-1, 1]) {
    for (let i = 0; i < 2; i++) {
      const w = mesh(C(0.001, 0.001, 0.08, 4), M(0xD8D0C8));
      w.position.set(s * 0.06, 0.9 + i * 0.015, -0.13);
      w.rotation.z = Math.PI / 2 + s * (0.1 + i * 0.1);
      w.rotation.y = s * 0.25; g.add(w);
    }
  }

  // Arms
  const leftArm = mesh(C(0.02, 0.018, 0.18, 8), fur);
  leftArm.position.set(-0.12, 0.62, -0.06); leftArm.rotation.x = -0.65; g.add(leftArm);
  const rightArm = mesh(C(0.02, 0.018, 0.18, 8), fur);
  rightArm.position.set(0.12, 0.62, -0.06); rightArm.rotation.x = -0.65; g.add(rightArm);
  // Sleeves
  const slL = mesh(C(0.03, 0.025, 0.06, 8), sweater);
  slL.position.set(-0.12, 0.68, -0.03); slL.rotation.x = -0.4; g.add(slL);
  const slR = mesh(C(0.03, 0.025, 0.06, 8), sweater);
  slR.position.set(0.12, 0.68, -0.03); slR.rotation.x = -0.4; g.add(slR);
  // Paws
  const pawL = mesh(S(0.018, 8), fur); pawL.position.set(-0.12, 0.55, -0.16); g.add(pawL);
  const pawR = mesh(S(0.018, 8), fur); pawR.position.set(0.12, 0.55, -0.16); g.add(pawR);

  // Bunny tail
  const tail = mesh(S(0.04, 10), fur);
  tail.position.set(0, 0.5, 0.15); g.add(tail);

  // Feet
  for (const s of [-1, 1]) {
    const foot = mesh(B(0.035, 0.015, 0.06), fur);
    foot.position.set(s * 0.04, 0.01, -0.01); g.add(foot);
  }

  return { head, body, leftArm, rightArm };
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// CHAMELEON — Frank — Architect
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
function buildChameleon(g, agentColor) {
  const skin = M(0x7AA886);
  const skinLight = M(0x9ABCA0, 0.7);
  const skinDark = M(0x5A886A);
  const jacket = M(0x555555, 0.75);

  // Body
  const body = mesh(C(0.1, 0.11, 0.3, 16), skin);
  body.position.y = 0.6; g.add(body);
  // Jacket
  const jacketM = mesh(C(0.115, 0.125, 0.28, 16), jacket);
  jacketM.position.y = 0.6; g.add(jacketM);
  // Shirt V
  const shirtV = mesh(Co(0.02, 0.06, 3), M(agentColor));
  shirtV.position.set(0, 0.74, -0.1); shirtV.rotation.x = Math.PI; g.add(shirtV);
  // Collar
  for (const s of [-1, 1]) {
    const col = mesh(B(0.035, 0.035, 0.025), M(0x666666, 0.75));
    col.position.set(s * 0.03, 0.76, -0.08); col.rotation.z = s * 0.25; g.add(col);
  }

  // Neck
  const neckM = mesh(C(0.06, 0.07, 0.08, 10), skin);
  neckM.position.set(0, 0.8, 0); g.add(neckM);

  // Head
  const head = mesh(S(0.16, 20), skin);
  head.position.y = 0.9; g.add(head);
  // Crest
  const crest = mesh(B(0.02, 0.1, 0.16), skinDark);
  crest.position.set(0, 1.03, 0.02); g.add(crest);
  // Snout — elongated
  const snout = mesh(S(0.06, 12), skinLight);
  snout.position.set(0, 0.87, -0.16); snout.scale.set(0.7, 0.55, 1.2); g.add(snout);
  // Mouth line
  const mouth = mesh(C(0.002, 0.002, 0.08, 4), skinDark);
  mouth.position.set(0, 0.84, -0.18); mouth.rotation.z = Math.PI / 2; g.add(mouth);

  // Eyes — big protruding chameleon turret eyes
  for (const s of [-1, 1]) {
    const turret = mesh(S(0.05, 12), skin);
    turret.position.set(s * 0.12, 0.93, -0.08); g.add(turret);
    const eye = mesh(S(0.035, 10), eyeWhiteMat);
    eye.position.set(s * 0.12, 0.93, -0.115); g.add(eye);
    const ir = mesh(S(0.02, 8), M(0xD4A840, 0.6));
    ir.position.set(s * 0.12, 0.93, -0.14); g.add(ir);
    const p = mesh(S(0.01, 6), irisDarkMat);
    p.position.set(s * 0.12, 0.93, -0.148); g.add(p);
    const sp = mesh(S(0.005, 6), specMat);
    sp.position.set(s * 0.12 + s * 0.008, 0.99, -0.152); g.add(sp);
  }

  // Curled tail
  const tail = mesh(T(0.1, 0.02, 8, 20, Math.PI * 1.3), skin);
  tail.position.set(0.05, 0.45, 0.22); tail.rotation.y = Math.PI / 2; tail.rotation.z = 0.3; g.add(tail);

  // Arms
  const leftArm = mesh(C(0.022, 0.018, 0.18, 8), skin);
  leftArm.position.set(-0.14, 0.62, -0.06); leftArm.rotation.x = -0.65; g.add(leftArm);
  const rightArm = mesh(C(0.022, 0.018, 0.18, 8), skin);
  rightArm.position.set(0.14, 0.62, -0.06); rightArm.rotation.x = -0.65; g.add(rightArm);
  // Sleeves
  const slvL = mesh(C(0.035, 0.03, 0.08, 8), jacket);
  slvL.position.set(-0.14, 0.68, -0.02); slvL.rotation.x = -0.35; g.add(slvL);
  const slvR = mesh(C(0.035, 0.03, 0.08, 8), jacket);
  slvR.position.set(0.14, 0.68, -0.02); slvR.rotation.x = -0.35; g.add(slvR);
  // Hands
  const handL = mesh(S(0.018, 8), skinLight); handL.position.set(-0.14, 0.55, -0.16); g.add(handL);
  const handR = mesh(S(0.018, 8), skinLight); handR.position.set(0.14, 0.55, -0.16); g.add(handR);

  // Feet
  for (const s of [-1, 1]) {
    const foot = mesh(B(0.04, 0.015, 0.055), skinDark);
    foot.position.set(s * 0.05, 0.01, -0.01); g.add(foot);
  }

  return { head, body, leftArm, rightArm };
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// MAIN EXPORT
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
export const builders = {
  fox: buildFox,
  bear: buildBear,
  cat: buildCat,
  owl: buildOwl,
  rabbit: buildRabbit,
  chameleon: buildChameleon,
};

export function buildAgentMesh(agentColor, animal = 'fox') {
  const group = new THREE.Group();
  const builder = builders[animal] || buildFox;
  const parts = builder(group, agentColor);
  const ring = addRing(group, agentColor);
  group.scale.set(1.3, 1.3, 1.3);

  // Dummy legs for animation compat (legs hidden when sitting)
  const leftLeg = new THREE.Object3D();
  leftLeg.position.set(-0.05, 0.3, 0);
  group.add(leftLeg);
  const rightLeg = new THREE.Object3D();
  rightLeg.position.set(0.05, 0.3, 0);
  group.add(rightLeg);

  group.userData = {
    head: parts.head,
    body: parts.body,
    leftArm: parts.leftArm,
    rightArm: parts.rightArm,
    leftLeg,
    rightLeg,
    ring,
  };

  return group;
}
