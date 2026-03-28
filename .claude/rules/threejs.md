---
paths:
  - "js/**/*.js"
  - "index.html"
---

# Three.js Conventions

- Import Three.js via import map: `import * as THREE from 'three'`
- Import addons from: `import { X } from 'three/addons/path/to/X.js'`
- Use Three.js r162+ API (no deprecated methods)
- Always set `castShadow` and `receiveShadow` on meshes
- Use `MeshStandardMaterial` as default (PBR), `MeshPhysicalMaterial` for glass
- Dispose geometries and materials when removing objects from scene
- Use `requestAnimationFrame` loop in main.js, pass delta time to all update methods
- OrthographicCamera only — no PerspectiveCamera
- All world units: 1 unit ≈ 1 meter
