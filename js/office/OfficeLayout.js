import * as THREE from 'three';
import { COLORS, ZONES, AGENTS } from '../utils/Constants.js';
import {
  createDesk, createChair, createMonitor, createLaptop,
  createConferenceTable, createSofa, createCoffeeTable,
  createPlant, createTallPlant, createWhiteboard,
  createBookshelf, createFilingCabinet, createBeanBag,
  createRug, createLargeDisplay, createWaterCooler, createFloorLamp
} from './Furniture.js';

const mat = (color, opts = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...opts });

export class OfficeLayout {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.deskPositions = {};
    this.conferenceSeats = [];
    this.loungeSeats = [];
    this.zoneData = {};

    this._buildZones();

    scene.add(this.group);
  }

  // ── Platform Builder ──
  _buildPlatform(w, d, zone) {
    const g = new THREE.Group();
    const sideH = 2.5;

    // Top slab
    const top = new THREE.Mesh(
      new THREE.BoxGeometry(w, 0.2, d),
      mat(zone.topColor)
    );
    top.position.y = -0.1;
    top.receiveShadow = true;
    top.castShadow = true;
    g.add(top);

    // Floor surface
    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(w - 0.1, 0.01, d - 0.1),
      mat(this._lighten(zone.topColor, 0.12), { roughness: 0.6 })
    );
    floor.position.y = 0.005;
    floor.receiveShadow = true;
    g.add(floor);

    // Edge trim
    const trimH = 0.08, trimW = 0.06;
    const trimMat = mat(this._darken(zone.topColor, 0.15));
    this._addTrim(g, 0, trimH / 2, d / 2 - trimW / 2, w, trimH, trimW, trimMat);
    this._addTrim(g, w / 2 - trimW / 2, trimH / 2, 0, trimW, trimH, d, trimMat);
    this._addTrim(g, 0, trimH / 2, -d / 2 + trimW / 2, w, trimH, trimW, trimMat);
    this._addTrim(g, -w / 2 + trimW / 2, trimH / 2, 0, trimW, trimH, d, trimMat);

    // Side walls
    const sides = [
      { x: 0, z: d / 2, w: w, d: 0.15, c: zone.sideColor },
      { x: w / 2, z: 0, w: 0.15, d: d, c: zone.sideDark },
      { x: -w / 2, z: 0, w: 0.15, d: d, c: zone.sideColor },
      { x: 0, z: -d / 2, w: w, d: 0.15, c: zone.sideDark },
    ];
    for (const s of sides) {
      const side = new THREE.Mesh(
        new THREE.BoxGeometry(s.w, sideH, s.d), mat(s.c)
      );
      side.position.set(s.x, -0.2 - sideH / 2, s.z);
      side.castShadow = true;
      g.add(side);
    }

    // Bottom cap
    const bottom = new THREE.Mesh(
      new THREE.BoxGeometry(w, 0.1, d),
      mat(this._darken(zone.sideDark, 0.2))
    );
    bottom.position.y = -0.2 - sideH - 0.05;
    g.add(bottom);

    return g;
  }

  _addTrim(g, x, y, z, w, h, d, material) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    m.position.set(x, y, z);
    g.add(m);
  }

  _lighten(hex, amount) {
    const r = Math.min(255, ((hex >> 16) & 0xff) + 255 * amount);
    const gr = Math.min(255, ((hex >> 8) & 0xff) + 255 * amount);
    const b = Math.min(255, (hex & 0xff) + 255 * amount);
    return (Math.round(r) << 16) | (Math.round(gr) << 8) | Math.round(b);
  }

  _darken(hex, amount) {
    const r = Math.max(0, ((hex >> 16) & 0xff) * (1 - amount));
    const gr = Math.max(0, ((hex >> 8) & 0xff) * (1 - amount));
    const b = Math.max(0, (hex & 0xff) * (1 - amount));
    return (Math.round(r) << 16) | (Math.round(gr) << 8) | Math.round(b);
  }

  // ── Zone Builder ──
  _buildZones() {
    for (const zone of ZONES) {
      const [x, y, z] = zone.position;
      const [w, d] = zone.size;

      const platform = this._buildPlatform(w, d, zone);
      platform.position.set(x, y, z);

      const furniture = new THREE.Group();
      furniture.position.set(x, y, z);

      this.zoneData[zone.id] = {
        platform,
        furniture,
        worldPos: new THREE.Vector3(x, y, z),
        size: zone.size,
      };

      switch (zone.id) {
        case 'workspace-a': this._furnishEngineering(furniture, zone); break;
        case 'workspace-b': this._furnishDesignStudio(furniture, zone); break;
        case 'conference': this._furnishConference(furniture, zone); break;
        case 'lounge': this._furnishLounge(furniture, zone); break;
        case 'research': this._furnishResearchLab(furniture, zone); break;
      }

      this.group.add(platform);
      this.group.add(furniture);
    }
  }

  // ── Engineering ──
  _furnishEngineering(g, zone) {
    const [x, y, z] = zone.position;
    const agents = AGENTS.filter(a => a.zone === zone.id);

    // 2x2 desk grid — left-center, rows at dz: -0.2 and 1.8
    const deskSetups = [
      { dx: -3, dz: -0.2 },
      { dx: -0.5, dz: -0.2 },
    ];

    agents.forEach((agentDef, i) => {
      const off = deskSetups[i];
      const desk = createDesk(); desk.position.set(off.dx, 0, off.dz); g.add(desk);
      const monitor = createMonitor(); monitor.position.set(off.dx, 0.76, off.dz - 0.15); g.add(monitor);
      const chair = createChair(agentDef.color); chair.position.set(off.dx, 0, off.dz + 0.7); g.add(chair);
      this.deskPositions[agentDef.id] = {
        worldPos: new THREE.Vector3(x + off.dx, y, z + off.dz + 0.7),
        deskPos: new THREE.Vector3(x + off.dx, y, z + off.dz),
        lookDir: new THREE.Vector3(0, 0, -1),
      };
    });

    // Extra desks — same columns, back row
    for (const dx of [-3, -0.5]) {
      const desk = createDesk(); desk.position.set(dx, 0, 1.8); g.add(desk);
      const laptop = createLaptop(); laptop.position.set(dx - 0.1, 0.76, 1.75); g.add(laptop);
      const chair = createChair(COLORS.fabric); chair.position.set(dx, 0, 2.5); g.add(chair);
    }

    const rug = createRug(5.5, 5, COLORS.rugCool); rug.position.set(-1.5, 0, 1.0); g.add(rug);
    const shelf = createBookshelf(); shelf.position.set(-5, 0, 1.5); g.add(shelf);
    const cab1 = createFilingCabinet(); cab1.position.set(-5, 0, -0.5); g.add(cab1);
    const cab2 = createFilingCabinet(); cab2.position.set(-5, 0, 0.5); g.add(cab2);
    const p1 = createTallPlant(); p1.position.set(-5.5, 0, 3); g.add(p1);
    const p2 = createPlant(); p2.position.set(-1.5, 0, 3.5); g.add(p2);
    const p3 = createPlant(); p3.position.set(-5.5, 0, -1.5); g.add(p3);
    const wb = createWhiteboard(); wb.position.set(-1.5, 0, -1.5); g.add(wb);
  }

  // ── Design Studio ──
  _furnishDesignStudio(g, zone) {
    const [x, y, z] = zone.position;
    const agents = AGENTS.filter(a => a.zone === zone.id);
    const deskSetups = [{ dx: -2, dz: -0.5 }, { dx: 1.5, dz: -0.5 }];

    agents.forEach((agentDef, i) => {
      const off = deskSetups[i];
      const desk = createDesk(); desk.position.set(off.dx, 0, off.dz); g.add(desk);
      const monitor = createMonitor(); monitor.position.set(off.dx, 0.76, off.dz - 0.15); g.add(monitor);
      const chair = createChair(agentDef.color); chair.position.set(off.dx, 0, off.dz + 0.7); g.add(chair);
      this.deskPositions[agentDef.id] = {
        worldPos: new THREE.Vector3(x + off.dx, y, z + off.dz + 0.7),
        deskPos: new THREE.Vector3(x + off.dx, y, z + off.dz),
        lookDir: new THREE.Vector3(0, 0, -1),
      };
    });

    const wb = createWhiteboard(); wb.position.set(3.5, 0, 0); wb.rotation.y = Math.PI / 2; g.add(wb);
    const display = createLargeDisplay(); display.position.set(1, 0, -3); g.add(display);
    const shelf = createBookshelf(); shelf.position.set(3.5, 0, -3); g.add(shelf);
    const p1 = createTallPlant(); p1.position.set(-3.5, 0, 2.5); g.add(p1);
    const p2 = createPlant(); p2.position.set(3.5, 0, 2.5); g.add(p2);
    const rug = createRug(4, 3, COLORS.rugWarm); rug.position.set(0, 0, 0); g.add(rug);
    const lamp = createFloorLamp(); lamp.position.set(-3.8, 0, 0); g.add(lamp);
  }

  // ── Conference Room ──
  _furnishConference(g, zone) {
    const [x, y, z] = zone.position;
    const table = createConferenceTable(); g.add(table);

    const seats = [
      { dx: -1.2, dz: -1.0, rot: 0 }, { dx: 0, dz: -1.0, rot: 0 }, { dx: 1.2, dz: -1.0, rot: 0 },
      { dx: -1.2, dz: 1.0, rot: Math.PI }, { dx: 0, dz: 1.0, rot: Math.PI }, { dx: 1.2, dz: 1.0, rot: Math.PI },
    ];
    for (const pos of seats) {
      const chair = createChair(COLORS.fabric); chair.position.set(pos.dx, 0, pos.dz); chair.rotation.y = pos.rot; g.add(chair);
      this.conferenceSeats.push(new THREE.Vector3(x + pos.dx, y, z + pos.dz));
    }

    const display = createLargeDisplay(); display.position.set(0, 0, -3); g.add(display);
    const p1 = createTallPlant(); p1.position.set(-3.5, 0, -2.5); g.add(p1);
    const p2 = createTallPlant(); p2.position.set(3.5, 0, -2.5); g.add(p2);
    const wc = createWaterCooler(); wc.position.set(3.5, 0, 2.5); g.add(wc);
    const rug = createRug(4, 3, COLORS.rugCool); rug.position.set(0, 0, 0); g.add(rug);
  }

  // ── Lounge ──
  _furnishLounge(g, zone) {
    const [x, y, z] = zone.position;

    const sofa1 = createSofa(); sofa1.position.set(-1, 0, -0.5); g.add(sofa1);
    const sofa2 = createSofa(); sofa2.position.set(-1, 0, 1.8); sofa2.rotation.y = Math.PI; g.add(sofa2);
    const sofa3 = createSofa(); sofa3.position.set(2.5, 0, 0.5); sofa3.rotation.y = -Math.PI / 2; g.add(sofa3);

    // Register sitting positions (world coords, y = platform level)
    // sofa1
    this.loungeSeats.push(new THREE.Vector3(x - 1, y, z - 0.5));
    // sofa2
    this.loungeSeats.push(new THREE.Vector3(x - 1, y, z + 1.8));
    // sofa3
    this.loungeSeats.push(new THREE.Vector3(x + 2.5, y, z + 0.5));
    // bean bags
    this.loungeSeats.push(new THREE.Vector3(x - 3, y, z + 1.5));
    this.loungeSeats.push(new THREE.Vector3(x - 3.5, y, z));
    // extra standing spot near coffee table
    this.loungeSeats.push(new THREE.Vector3(x + 0.5, y, z + 0.65));

    const ct = createCoffeeTable(); ct.position.set(-1, 0, 0.65); g.add(ct);
    const bb1 = createBeanBag(COLORS.cushionTeal); bb1.position.set(-3, 0, 1.5); g.add(bb1);
    const bb2 = createBeanBag(COLORS.cushionOrange); bb2.position.set(-3.5, 0, 0); g.add(bb2);
    const rug = createRug(6, 4.5, COLORS.rugWarm); rug.position.set(0, 0, 0.4); g.add(rug);
    const shelf = createBookshelf(); shelf.position.set(3.5, 0, -2.8); g.add(shelf);
    const lamp = createFloorLamp(); lamp.position.set(-3.8, 0, -2); g.add(lamp);
    const p1 = createTallPlant(); p1.position.set(-3.5, 0, 2.5); g.add(p1);
    const p2 = createTallPlant(); p2.position.set(3.5, 0, 2.5); g.add(p2);
  }

  // ── Research Lab ──
  _furnishResearchLab(g, zone) {
    const [x, y, z] = zone.position;
    const agents = AGENTS.filter(a => a.zone === zone.id);
    const deskSetups = [{ dx: -2.0, dz: 0.5 }, { dx: 1.5, dz: 0.5 }];

    agents.forEach((agentDef, i) => {
      const off = deskSetups[i];
      const desk = createDesk(); desk.position.set(off.dx, 0, off.dz); g.add(desk);
      const monitor = createMonitor(); monitor.position.set(off.dx, 0.76, off.dz - 0.15); g.add(monitor);
      const chair = createChair(agentDef.color); chair.position.set(off.dx, 0, off.dz + 0.7); g.add(chair);
      this.deskPositions[agentDef.id] = {
        worldPos: new THREE.Vector3(x + off.dx, y, z + off.dz + 0.7),
        deskPos: new THREE.Vector3(x + off.dx, y, z + off.dz),
        lookDir: new THREE.Vector3(0, 0, -1),
      };
    });

    const s1 = createBookshelf(); s1.position.set(-3.5, 0, -2.8); g.add(s1);
    const s2 = createBookshelf(); s2.position.set(-2.3, 0, -2.8); g.add(s2);
    const s3 = createBookshelf(); s3.position.set(3.5, 0, -2.8); g.add(s3);
    const cab1 = createFilingCabinet(); cab1.position.set(3.5, 0, 0); g.add(cab1);
    const cab2 = createFilingCabinet(); cab2.position.set(3.5, 0, 1); g.add(cab2);
    const wb = createWhiteboard(); wb.position.set(0, 0, -3); g.add(wb);
    const p1 = createTallPlant(); p1.position.set(-3.5, 0, 2.5); g.add(p1);
    const p2 = createPlant(); p2.position.set(3.5, 0, 2.5); g.add(p2);
    const lamp = createFloorLamp(); lamp.position.set(-3.8, 0, 1); g.add(lamp);
    const rug = createRug(4, 3, COLORS.rugWarm); rug.position.set(0, 0, 0.5); g.add(rug);
  }
}
