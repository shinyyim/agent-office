import * as THREE from 'three';
import { COLORS } from '../utils/Constants.js';

const mat = (color, opts = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...opts });

const metalMat = (color = COLORS.metal) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.3, metalness: 0.1 });

const fabricMat = (color) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.95 });

function box(w, h, d) {
  return new THREE.BoxGeometry(w, h, d);
}

// ── Desk ──

export function createDesk() {
  const g = new THREE.Group();
  const topMat = mat(COLORS.woodLight);
  const legMat = metalMat();

  const top = new THREE.Mesh(box(1.4, 0.04, 0.7), topMat);
  top.position.y = 0.74;
  top.castShadow = true;
  top.receiveShadow = true;
  g.add(top);

  // Modesty panel
  const panel = new THREE.Mesh(box(1.3, 0.4, 0.02), mat(COLORS.wood));
  panel.position.set(0, 0.5, -0.33);
  g.add(panel);

  const legGeo = box(0.03, 0.72, 0.03);
  for (const [x, z] of [[-0.65, -0.3], [0.65, -0.3], [-0.65, 0.3], [0.65, 0.3]]) {
    const leg = new THREE.Mesh(legGeo, legMat);
    leg.position.set(x, 0.36, z);
    leg.castShadow = true;
    g.add(leg);
  }

  // Cross bar
  const crossBar = new THREE.Mesh(box(1.3, 0.02, 0.02), legMat);
  crossBar.position.set(0, 0.1, 0);
  g.add(crossBar);

  return g;
}

// ── Chair ──

export function createChair(color = COLORS.fabric) {
  const g = new THREE.Group();
  const seatMat = fabricMat(color);
  const frameMat = metalMat();

  const seat = new THREE.Mesh(box(0.42, 0.05, 0.4), seatMat);
  seat.position.y = 0.45;
  seat.castShadow = true;
  g.add(seat);

  const back = new THREE.Mesh(box(0.42, 0.38, 0.04), seatMat);
  back.position.set(0, 0.68, -0.18);
  back.castShadow = true;
  g.add(back);

  const post = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.02, 0.38, 8), frameMat
  );
  post.position.y = 0.22;
  g.add(post);

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.2, 0.03, 16), frameMat
  );
  base.position.y = 0.015;
  g.add(base);

  // Armrests
  for (const x of [-0.22, 0.22]) {
    const arm = new THREE.Mesh(box(0.03, 0.18, 0.25), frameMat);
    arm.position.set(x, 0.56, -0.05);
    g.add(arm);
    const armTop = new THREE.Mesh(box(0.06, 0.02, 0.12), seatMat);
    armTop.position.set(x, 0.66, 0.02);
    g.add(armTop);
  }

  return g;
}

// ── Monitor ──

export function createMonitor() {
  const g = new THREE.Group();
  const bodyMat = mat(0x333333, { roughness: 0.2 });
  const screenMat = mat(COLORS.screenGlow, {
    roughness: 0.1, emissive: 0xdde8f0, emissiveIntensity: 0.2
  });

  // Screen
  const screenFrame = new THREE.Mesh(box(0.48, 0.3, 0.02), bodyMat);
  screenFrame.position.set(0, 0.38, 0);
  g.add(screenFrame);

  const screen = new THREE.Mesh(box(0.44, 0.26, 0.005), screenMat);
  screen.position.set(0, 0.38, 0.013);
  g.add(screen);

  // Stand
  const neck = new THREE.Mesh(box(0.04, 0.14, 0.04), bodyMat);
  neck.position.set(0, 0.16, 0);
  g.add(neck);

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.12, 0.02, 16), bodyMat
  );
  base.position.y = 0.01;
  g.add(base);

  return g;
}

// ── Laptop ──

export function createLaptop() {
  const g = new THREE.Group();
  const bodyMat = mat(0x888888, { roughness: 0.3 });
  const screenMat = mat(COLORS.screenGlow, {
    roughness: 0.2, emissive: 0xdde8f0, emissiveIntensity: 0.15
  });

  const base = new THREE.Mesh(box(0.28, 0.012, 0.2), bodyMat);
  base.position.y = 0.006;
  g.add(base);

  const screen = new THREE.Mesh(box(0.26, 0.18, 0.008), screenMat);
  screen.position.set(0, 0.1, -0.09);
  screen.rotation.x = -0.25;
  g.add(screen);

  const frame = new THREE.Mesh(box(0.28, 0.19, 0.01), bodyMat);
  frame.position.set(0, 0.1, -0.092);
  frame.rotation.x = -0.25;
  g.add(frame);

  return g;
}

// ── Conference Table ──

export function createConferenceTable() {
  const g = new THREE.Group();
  const topMat = mat(COLORS.woodDark);
  const legMat = metalMat();

  const top = new THREE.Mesh(box(3.2, 0.06, 1.4), topMat);
  top.position.y = 0.74;
  top.castShadow = true;
  top.receiveShadow = true;
  g.add(top);

  for (const x of [-1.0, 1.0]) {
    const leg = new THREE.Mesh(box(0.08, 0.7, 0.6), legMat);
    leg.position.set(x, 0.35, 0);
    leg.castShadow = true;
    g.add(leg);
  }

  return g;
}

// ── Sofa ──

export function createSofa() {
  const g = new THREE.Group();
  const cushionMat = fabricMat(0xc4b5a5);
  const frameMat = mat(COLORS.woodDark);

  const seat = new THREE.Mesh(box(1.6, 0.2, 0.65), cushionMat);
  seat.position.set(0, 0.3, 0);
  seat.castShadow = true;
  g.add(seat);

  const back = new THREE.Mesh(box(1.6, 0.35, 0.12), cushionMat);
  back.position.set(0, 0.55, -0.26);
  back.castShadow = true;
  g.add(back);

  const frame = new THREE.Mesh(box(1.64, 0.18, 0.7), frameMat);
  frame.position.set(0, 0.09, 0);
  frame.castShadow = true;
  g.add(frame);

  for (const x of [-0.78, 0.78]) {
    const arm = new THREE.Mesh(box(0.08, 0.28, 0.65), cushionMat);
    arm.position.set(x, 0.44, 0);
    arm.castShadow = true;
    g.add(arm);
  }

  return g;
}

// ── Coffee Table ──

export function createCoffeeTable() {
  const g = new THREE.Group();
  const topMat = mat(COLORS.wood);
  const legMat = metalMat();

  const top = new THREE.Mesh(box(0.7, 0.03, 0.45), topMat);
  top.position.y = 0.4;
  top.castShadow = true;
  top.receiveShadow = true;
  g.add(top);

  for (const [x, z] of [[-0.3, -0.18], [0.3, -0.18], [-0.3, 0.18], [0.3, 0.18]]) {
    const leg = new THREE.Mesh(box(0.02, 0.38, 0.02), legMat);
    leg.position.set(x, 0.19, z);
    g.add(leg);
  }

  return g;
}

// ── Plant (lollipop tree style) ──

export function createPlant() {
  const g = new THREE.Group();

  // Pot
  const pot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.11, 0.25, 12),
    mat(COLORS.concrete)
  );
  pot.position.y = 0.125;
  pot.castShadow = true;
  g.add(pot);

  // Soil
  const soil = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.12, 0.03, 12),
    mat(0x6a5a48)
  );
  soil.position.y = 0.24;
  g.add(soil);

  // Trunk
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.035, 0.45, 8),
    mat(COLORS.trunk)
  );
  trunk.position.y = 0.47;
  trunk.castShadow = true;
  g.add(trunk);

  // Canopy sphere
  const greenVariant = 0x6b9e5a + Math.floor(Math.random() * 0x101010);
  const canopy = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 16, 12),
    mat(greenVariant)
  );
  canopy.position.y = 0.82;
  canopy.castShadow = true;
  g.add(canopy);

  return g;
}

// ── Tall Plant ──

export function createTallPlant() {
  const g = new THREE.Group();

  const pot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.14, 0.3, 12),
    mat(COLORS.concrete)
  );
  pot.position.y = 0.15;
  pot.castShadow = true;
  g.add(pot);

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.04, 0.7, 8),
    mat(COLORS.trunk)
  );
  trunk.position.y = 0.65;
  trunk.castShadow = true;
  g.add(trunk);

  const greenVariant = 0x5a8e4a + Math.floor(Math.random() * 0x101010);
  const canopy = new THREE.Mesh(
    new THREE.SphereGeometry(0.4, 16, 12),
    mat(greenVariant)
  );
  canopy.position.y = 1.2;
  canopy.castShadow = true;
  g.add(canopy);

  return g;
}

// ── Bookshelf ──

export function createBookshelf() {
  const g = new THREE.Group();
  const frameMat = mat(COLORS.wood);
  const fw = 0.9, fh = 1.6, fd = 0.3;

  // Back panel
  const back = new THREE.Mesh(box(fw, fh, 0.02), frameMat);
  back.position.set(0, fh / 2, -fd / 2 + 0.01);
  g.add(back);

  // Sides
  for (const x of [-fw / 2 + 0.02, fw / 2 - 0.02]) {
    const side = new THREE.Mesh(box(0.04, fh, fd), frameMat);
    side.position.set(x, fh / 2, 0);
    side.castShadow = true;
    g.add(side);
  }

  // Shelves + books
  const shelfY = [0.02, 0.4, 0.8, 1.2, 1.55];
  const bookColors = [COLORS.bookRed, COLORS.bookBlue, COLORS.bookGreen, COLORS.bookYellow, 0x8a6a5a, 0x5a6a8a];

  for (const sy of shelfY) {
    const shelf = new THREE.Mesh(box(fw - 0.08, 0.03, fd), frameMat);
    shelf.position.set(0, sy, 0);
    g.add(shelf);

    // Books on shelf (except bottom)
    if (sy > 0.1 && Math.random() > 0.15) {
      let bx = -fw / 2 + 0.12;
      while (bx < fw / 2 - 0.12) {
        const bw = 0.04 + Math.random() * 0.06;
        const bh = 0.2 + Math.random() * 0.12;
        const bc = bookColors[Math.floor(Math.random() * bookColors.length)];
        const book = new THREE.Mesh(box(bw, bh, fd - 0.06), mat(bc));
        book.position.set(bx + bw / 2, sy + 0.03 + bh / 2, 0.02);
        g.add(book);
        bx += bw + 0.01;
      }
    }
  }

  return g;
}

// ── Filing Cabinet ──

export function createFilingCabinet() {
  const g = new THREE.Group();
  const bodyMat = metalMat(COLORS.metalDark);

  const body = new THREE.Mesh(box(0.45, 0.7, 0.4), bodyMat);
  body.position.y = 0.35;
  body.castShadow = true;
  g.add(body);

  // Drawer lines
  for (const dy of [0.18, 0.42, 0.62]) {
    const line = new THREE.Mesh(box(0.4, 0.005, 0.005), mat(0x555555));
    line.position.set(0, dy, 0.201);
    g.add(line);
  }

  // Handles
  for (const dy of [0.1, 0.3, 0.52]) {
    const handle = new THREE.Mesh(box(0.08, 0.02, 0.02), metalMat(0xaaaaaa));
    handle.position.set(0, dy, 0.21);
    g.add(handle);
  }

  return g;
}

// ── Bean Bag ──

export function createBeanBag(color = COLORS.cushionTeal) {
  const g = new THREE.Group();
  const geo = new THREE.SphereGeometry(0.3, 16, 12);
  const mesh = new THREE.Mesh(geo, fabricMat(color));
  mesh.scale.set(1, 0.55, 1);
  mesh.position.y = 0.17;
  mesh.castShadow = true;
  g.add(mesh);
  return g;
}

// ── Rug ──

export function createRug(w = 3, d = 2, color = COLORS.rugWarm) {
  const g = new THREE.Group();
  const rug = new THREE.Mesh(box(w, 0.02, d), fabricMat(color));
  rug.position.y = 0.01;
  rug.receiveShadow = true;
  g.add(rug);
  return g;
}

// ── Whiteboard ──

export function createWhiteboard() {
  const g = new THREE.Group();

  const frame = new THREE.Mesh(box(2.0, 1.2, 0.04), metalMat(0x888888));
  frame.position.y = 1.8;
  g.add(frame);

  const surface = new THREE.Mesh(box(1.88, 1.08, 0.005), mat(0xf8f8f0));
  surface.position.set(0, 1.8, 0.025);
  g.add(surface);

  // Tray
  const tray = new THREE.Mesh(box(0.8, 0.03, 0.06), metalMat(0x999999));
  tray.position.set(0, 1.2, 0.05);
  g.add(tray);

  // Markers
  for (let i = 0; i < 3; i++) {
    const colors = [0xdd4444, 0x4444dd, 0x222222];
    const marker = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.008, 0.1, 6),
      mat(colors[i])
    );
    marker.rotation.z = Math.PI / 2;
    marker.position.set(-0.15 + i * 0.15, 1.23, 0.05);
    g.add(marker);
  }

  return g;
}

// ── Large Display (TV/Screen) ──

export function createLargeDisplay() {
  const g = new THREE.Group();
  const frameMat = mat(0x222222, { roughness: 0.2 });
  const screenMat = mat(COLORS.screenGlow, {
    roughness: 0.1, emissive: 0xdde8f0, emissiveIntensity: 0.25
  });

  const frame = new THREE.Mesh(box(2.4, 1.4, 0.06), frameMat);
  frame.position.y = 1.8;
  frame.castShadow = true;
  g.add(frame);

  const screen = new THREE.Mesh(box(2.2, 1.2, 0.005), screenMat);
  screen.position.set(0, 1.8, 0.035);
  g.add(screen);

  return g;
}

// ── Water Cooler ──

export function createWaterCooler() {
  const g = new THREE.Group();

  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.14, 0.6, 12),
    mat(0xeeeeee)
  );
  body.position.y = 0.3;
  body.castShadow = true;
  g.add(body);

  // Jug
  const jug = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.1, 0.35, 12),
    new THREE.MeshPhysicalMaterial({
      color: 0xaaddee, transparent: true, opacity: 0.4, roughness: 0.1
    })
  );
  jug.position.y = 0.78;
  g.add(jug);

  // Tap
  const tap = new THREE.Mesh(box(0.04, 0.03, 0.06), metalMat(0x999999));
  tap.position.set(0, 0.45, 0.14);
  g.add(tap);

  return g;
}

// ── Floor Lamp ──

export function createFloorLamp() {
  const g = new THREE.Group();

  // Base
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.14, 0.03, 16),
    metalMat(0x444444)
  );
  base.position.y = 0.015;
  g.add(base);

  // Post
  const post = new THREE.Mesh(
    new THREE.CylinderGeometry(0.015, 0.02, 1.5, 8),
    metalMat(0x444444)
  );
  post.position.y = 0.78;
  post.castShadow = true;
  g.add(post);

  // Shade
  const shade = new THREE.Mesh(
    new THREE.ConeGeometry(0.18, 0.22, 16, 1, true),
    mat(0xf0e8d8, { side: THREE.DoubleSide })
  );
  shade.position.y = 1.55;
  shade.rotation.x = Math.PI;
  g.add(shade);

  return g;
}
