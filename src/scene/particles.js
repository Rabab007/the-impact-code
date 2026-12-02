import * as THREE from 'three';
import { particleFragment, particleVertex } from './shaders.js';
import { mulberry32 } from '../util.js';

export function createParticles(count) {
  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);
  const seeds = new Float32Array(count);
  const rand = mulberry32(0x50414943);

  for (let i = 0; i < count; i += 1) {
    positions[i * 3] = (rand() - 0.5) * 28;
    positions[i * 3 + 1] = (rand() - 0.35) * 14;
    positions[i * 3 + 2] = rand() * 36 - 20;
    sizes[i] = 1.4 + rand() * 3.2;
    phases[i] = rand();
    seeds[i] = rand();
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));

  const uniforms = {
    uTime: { value: 0 },
    uPixelRatio: { value: 1 },
    uRush: { value: 0.04 },
    uConverge: { value: 0 },
    uKeep: { value: 1 },
    uOpacity: { value: 0.08 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: particleVertex,
    fragmentShader: particleFragment,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });

  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.raycast = () => {};

  return {
    points,
    uniforms,
    update(time) {
      uniforms.uTime.value = time;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
