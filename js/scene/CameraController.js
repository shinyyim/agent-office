import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export class CameraController {
  constructor(sceneManager, canvas) {
    this.sm = sceneManager;

    this.controls = new OrbitControls(sceneManager.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.screenSpacePanning = true;

    // Distance limits for perspective zoom
    this.controls.minDistance = 10;
    this.controls.maxDistance = 80;

    // Angle limits
    this.controls.maxPolarAngle = Math.PI / 2.2;
    this.controls.minPolarAngle = 0.3;

    this.controls.enableRotate = true;
    this.controls.rotateSpeed = 0.5;
    this.controls.panSpeed = 0.8;

    // Left-drag rotates, right-drag pans
    this.controls.mouseButtons = {
      LEFT: 0,
      MIDDLE: 1,
      RIGHT: 2,
    };

    this.controls.target.set(0, 2, 0);
    this.controls.update();
  }

  panTo(x, z) {
    this.controls.target.set(x, 0, z);
  }

  update() {
    this.controls.update();
  }
}
