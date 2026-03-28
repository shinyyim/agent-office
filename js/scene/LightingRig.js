import * as THREE from 'three';

export class LightingRig {
  constructor(scene) {
    // Clean ambient
    const ambient = new THREE.AmbientLight(0xffffff, 0.45);
    scene.add(ambient);

    // Hemisphere: cool sky, neutral ground
    const hemi = new THREE.HemisphereLight(0xe8f0f8, 0xd0d0d0, 0.35);
    scene.add(hemi);

    // Main directional (sun) — higher res shadows
    const sun = new THREE.DirectionalLight(0xffffff, 1.5);
    sun.position.set(20, 30, 15);
    sun.castShadow = true;
    sun.shadow.mapSize.set(4096, 4096);
    sun.shadow.camera.left = -35;
    sun.shadow.camera.right = 35;
    sun.shadow.camera.top = 35;
    sun.shadow.camera.bottom = -35;
    sun.shadow.camera.near = 0.5;
    sun.shadow.camera.far = 100;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.02;
    scene.add(sun);

    // Soft fill from opposite
    const fill = new THREE.DirectionalLight(0xd8e4f0, 0.3);
    fill.position.set(-15, 18, -10);
    scene.add(fill);

    // Subtle warm center light
    const warm = new THREE.PointLight(0xfff0e0, 0.15, 50);
    warm.position.set(0, 10, 0);
    scene.add(warm);
  }
}
