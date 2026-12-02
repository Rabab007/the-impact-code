import * as THREE from 'three';
import {
  coreFragment,
  coreVertex,
  floorFragment,
  floorVertex,
  portalFragment,
  portalVertex,
} from './shaders.js';
import { mulberry32 } from '../util.js';

function makeEnvironmentMap(renderer) {
  const env = new THREE.Scene();
  const cards = [
    { color: 0x08324a, w: 14, h: 7, p: [0, 2.2, -8], r: 0 },
    { color: 0x0b6d96, w: 2.4, h: 8, p: [-8, 1.5, 0], r: Math.PI / 2 },
    { color: 0x0a557c, w: 2.2, h: 7, p: [8, 1.2, 1], r: -Math.PI / 2 },
    { color: 0x123655, w: 16, h: 5, p: [0, -5, 0], r: -Math.PI / 2 },
    { color: 0x1a4560, w: 5, h: 2.2, p: [0, 6.5, -2], r: 0.2 },
    { color: 0x123040, w: 4, h: 4, p: [3, 2, 6], r: Math.PI },
  ];
  const geos = [];
  const mats = [];
  cards.forEach((card) => {
    const geo = new THREE.PlaneGeometry(card.w, card.h);
    const mat = new THREE.MeshBasicMaterial({ color: card.color, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(card.p[0], card.p[1], card.p[2]);
    mesh.rotation.y = card.r;
    if (card.p[1] < 0) mesh.rotation.x = card.r;
    env.add(mesh);
    geos.push(geo);
    mats.push(mat);
  });
  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromScene(env, 0.04);
  pmrem.dispose();
  geos.forEach((geo) => geo.dispose());
  mats.forEach((mat) => mat.dispose());
  return target.texture;
}

function addWireBox(scene, position, scale, opacity) {
  const geo = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1));
  const mat = new THREE.LineBasicMaterial({
    color: 0x6fdfff,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const lines = new THREE.LineSegments(geo, mat);
  lines.position.set(position[0], position[1], position[2]);
  lines.scale.set(scale[0], scale[1], scale[2]);
  lines.raycast = () => {};
  scene.add(lines);
  return lines;
}

export function createEnvironment(scene, renderer, quality) {
  const envMap = makeEnvironmentMap(renderer);
  scene.environment = envMap;
  scene.background = new THREE.Color('#02050d');
  scene.fog = new THREE.FogExp2(0x02050d, quality === 'low' ? 0.02 : 0.026);

  scene.add(new THREE.AmbientLight(0x16324a, 0.55));
  const hemi = new THREE.HemisphereLight(0x8fdfff, 0x02050d, 0.46);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(0xd7f4ff, 1.15);
  key.position.set(4.5, 6.5, 7);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x1677ff, 0.55);
  rim.position.set(-6, 2.5, -4);
  scene.add(rim);
  const point = new THREE.PointLight(0x50dfff, 12, 28, 2);
  point.position.set(0, 1.4, 3.5);
  scene.add(point);

  const floorUniforms = {
    uTime: { value: 0 },
    uOpacity: { value: 0 },
    uEnergy: { value: 0 },
  };
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(80, 80),
    new THREE.ShaderMaterial({
      uniforms: floorUniforms,
      vertexShader: floorVertex,
      fragmentShader: floorFragment,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -1.55;
  floor.raycast = () => {};
  scene.add(floor);

  const portalUniforms = {
    uTime: { value: 0 },
    uOpen: { value: 0 },
  };
  const portal = new THREE.Mesh(
    new THREE.PlaneGeometry(6.4, 7.2),
    new THREE.ShaderMaterial({
      uniforms: portalUniforms,
      vertexShader: portalVertex,
      fragmentShader: portalFragment,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      side: THREE.DoubleSide,
    }),
  );
  portal.position.set(0, 1.05, 0);
  portal.raycast = () => {};
  scene.add(portal);

  const towers = [
    addWireBox(scene, [-8.2, 1.4, -7], [0.7, 4.8, 0.7], 0.07),
    addWireBox(scene, [-6.2, 0.5, -9], [1.5, 2.4, 1.5], 0.05),
    addWireBox(scene, [7.6, 1.1, -8], [0.8, 4.2, 0.8], 0.06),
    addWireBox(scene, [5.8, 0.2, -5.5], [1.6, 1.8, 1.6], 0.045),
    addWireBox(scene, [-10, 2.2, -14], [0.45, 6.5, 0.45], 0.05),
    addWireBox(scene, [10, 1.8, -13], [0.55, 5.5, 0.55], 0.05),
  ];

  const debris = [];
  const rand = mulberry32(19);
  const debrisGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1));
  for (let i = 0; i < (quality === 'low' ? 8 : 16); i += 1) {
    const mat = new THREE.LineBasicMaterial({
      color: 0x7adfff,
      transparent: true,
      opacity: 0.08 + rand() * 0.08,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const mesh = new THREE.LineSegments(debrisGeo, mat);
    const radius = 11 + rand() * 7;
    const angle = rand() * Math.PI * 2;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius - 6;
    mesh.position.set(Math.abs(x) < 5 ? Math.sign(x || 1) * 6.5 : x, rand() * 3.2 - 0.2, Math.min(z, -7));
    const scale = 0.25 + rand() * 0.7;
    mesh.scale.setScalar(scale);
    mesh.userData.spin = (rand() - 0.5) * 0.15;
    mesh.raycast = () => {};
    scene.add(mesh);
    debris.push(mesh);
  }

  const coreUniforms = {
    uTime: { value: 0 },
    uIntensity: { value: 0 },
    uPhase: { value: 0.4 },
  };
  const core = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, quality === 'low' ? 16 : 32, quality === 'low' ? 12 : 24),
    new THREE.ShaderMaterial({
      uniforms: coreUniforms,
      vertexShader: coreVertex,
      fragmentShader: coreFragment,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    }),
  );
  core.position.set(0, 0.95, 0);
  core.visible = false;
  core.raycast = () => {};
  scene.add(core);

  const ringGeo = new THREE.TorusGeometry(0.85, 0.012, 8, 80);
  const rings = [0, 1].map((index) => {
    const mesh = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({
        color: 0xc8f6ff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    mesh.position.copy(core.position);
    mesh.rotation.x = index === 0 ? Math.PI / 2 : 0.4;
    mesh.visible = false;
    mesh.raycast = () => {};
    scene.add(mesh);
    return mesh;
  });

  let energy = 0;

  return {
    envMap,
    portalOpen: portalUniforms.uOpen,
    floorOpacity: floorUniforms.uOpacity,
    energyUniform: floorUniforms.uEnergy,
    core,
    coreUniforms,
    placePortal(z) {
      portal.position.z = z;
    },
    setEnergy(value) {
      energy = value;
    },
    showCore() {
      core.visible = true;
      rings.forEach((ring) => {
        ring.visible = true;
      });
    },
    pulseCore() {
      coreUniforms.uIntensity.value = 2.4;
    },
    update(time) {
      floorUniforms.uTime.value = time;
      portalUniforms.uTime.value = time;
      coreUniforms.uTime.value = time;
      floorUniforms.uEnergy.value += (energy - floorUniforms.uEnergy.value) * 0.04;
      point.position.x = Math.sin(time * 0.21) * 3.2;
      point.position.z = 3.2 + Math.cos(time * 0.17) * 1.6;
      portal.visible = portalUniforms.uOpen.value > 0.012;
      debris.forEach((mesh) => {
        mesh.rotation.y += mesh.userData.spin * 0.016;
        mesh.rotation.x += mesh.userData.spin * 0.004;
      });
      towers.forEach((tower, index) => {
        tower.rotation.y = Math.sin(time * 0.05 + index) * 0.08;
      });
      if (core.visible) {
        core.scale.setScalar(1 + Math.sin(time * 1.4) * 0.06);
        coreUniforms.uIntensity.value += (1.7 - coreUniforms.uIntensity.value) * 0.04;
        rings.forEach((ring, index) => {
          ring.rotation.z += 0.004 + index * 0.002;
          ring.material.opacity += (0.75 - ring.material.opacity) * 0.05;
          const scale = 1 + index * 0.35 + (floorUniforms.uEnergy.value * 0.2);
          ring.scale.setScalar(scale);
        });
      }
    },
    reset() {
      core.visible = false;
      coreUniforms.uIntensity.value = 0;
      rings.forEach((ring) => {
        ring.visible = false;
        ring.material.opacity = 0;
        ring.scale.setScalar(0.2);
      });
      floorUniforms.uOpacity.value = 0;
      floorUniforms.uEnergy.value = 0;
      energy = 0;
    },
  };
}
