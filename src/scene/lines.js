import * as THREE from 'three';
import { LINKS } from './layout.js';

function makeLine() {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 80);
  const material = new THREE.LineBasicMaterial({
    color: 0x8ae9ff,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const line = new THREE.Line(geometry, material);
  line.frustumCulled = false;
  line.raycast = () => {};
  line.userData.opacity = 0;
  return line;
}

export function createLinks(scene) {
  const lines = Array.from({ length: Math.max(LINKS.length, 9) }, () => {
    const line = makeLine();
    scene.add(line);
    return line;
  });
  const center = new THREE.Vector3(0, 0.95, 0);
  let mode = 'constellation';

  function write(line, ax, ay, az, bx, by, bz) {
    const positions = line.geometry.attributes.position.array;
    positions[0] = ax;
    positions[1] = ay;
    positions[2] = az;
    positions[3] = bx;
    positions[4] = by;
    positions[5] = bz;
    line.geometry.attributes.position.needsUpdate = true;
  }

  return {
    setMode(next) {
      mode = next;
    },
    update(cubes, discovered) {
      const list = [...cubes.values()];
      if (mode === 'core') {
        list.forEach((cube, index) => {
          const line = lines[index];
          const p = cube.outer.position;
          write(line, p.x, p.y, p.z, center.x, center.y, center.z);
          line.visible = true;
          line.userData.opacity += (0.72 - line.userData.opacity) * 0.08;
          line.material.opacity = line.userData.opacity;
        });
        for (let i = list.length; i < lines.length; i += 1) {
          lines[i].visible = false;
        }
        return;
      }

      LINKS.forEach((pair, index) => {
        const line = lines[index];
        const a = list[pair[0]];
        const b = list[pair[1]];
        if (!a || !b) return;
        write(line, a.outer.position.x, a.outer.position.y, a.outer.position.z, b.outer.position.x, b.outer.position.y, b.outer.position.z);
        const lit = discovered.has(a.id) && discovered.has(b.id);
        const partial = discovered.has(a.id) || discovered.has(b.id);
        const target = lit ? 0.48 : partial ? 0.14 : 0.035;
        line.userData.opacity += (target - line.userData.opacity) * 0.06;
        line.material.opacity = line.userData.opacity;
        line.visible = line.userData.opacity > 0.01;
      });
      for (let i = LINKS.length; i < lines.length; i += 1) lines[i].visible = false;
    },
    reset() {
      mode = 'constellation';
      lines.forEach((line) => {
        line.userData.opacity = 0;
        line.material.opacity = 0;
      });
    },
  };
}
