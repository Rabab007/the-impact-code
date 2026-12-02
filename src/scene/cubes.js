import * as THREE from 'three';
import gsap from 'gsap';
import {
  circuitFragment,
  circuitVertex,
  coreFragment,
  coreVertex,
  haloFragment,
  haloVertex,
  shellFragment,
  shellVertex,
} from './shaders.js';
import { hashSeed, mulberry32 } from '../util.js';

const PANEL_SPECS = [
  { pos: [0, 0, 0.5], rot: [0, 0, 0], normal: [0, 0, 1] },
  { pos: [0, 0, -0.5], rot: [0, Math.PI, 0], normal: [0, 0, -1] },
  { pos: [0.5, 0, 0], rot: [0, Math.PI / 2, 0], normal: [1, 0, 0] },
  { pos: [-0.5, 0, 0], rot: [0, -Math.PI / 2, 0], normal: [-1, 0, 0] },
  { pos: [0, 0.5, 0], rot: [-Math.PI / 2, 0, 0], normal: [0, 1, 0] },
  { pos: [0, -0.5, 0], rot: [Math.PI / 2, 0, 0], normal: [0, -1, 0] },
];

function drawCircuit(context, size, rand) {
  context.clearRect(0, 0, size, size);
  context.lineCap = 'round';
  context.lineJoin = 'round';
  const traces = 16 + Math.floor(rand() * 8);
  for (let i = 0; i < traces; i += 1) {
    const horizontal = rand() > 0.42;
    context.beginPath();
    context.strokeStyle = rand() > 0.9 ? 'rgba(255, 196, 146, 0.95)' : 'rgba(150, 232, 255, 0.96)';
    context.lineWidth = rand() > 0.78 ? 4.2 : 2.4;
    if (horizontal) {
      const y = size * (0.08 + rand() * 0.84);
      let x = size * rand() * 0.12;
      context.moveTo(x, y);
      while (x < size * 0.94) {
        x += size * (0.05 + rand() * 0.15);
        context.lineTo(Math.min(x, size * 0.96), y + (rand() - 0.5) * size * 0.035);
      }
    } else {
      const x = size * (0.08 + rand() * 0.84);
      let y = size * 0.06;
      context.moveTo(x, y);
      while (y < size * 0.94) {
        y += size * (0.06 + rand() * 0.16);
        context.lineTo(x + (rand() - 0.5) * size * 0.03, Math.min(y, size * 0.96));
      }
    }
    context.stroke();
  }
  const vias = 16 + Math.floor(rand() * 14);
  for (let i = 0; i < vias; i += 1) {
    const x = size * (0.08 + rand() * 0.84);
    const y = size * (0.08 + rand() * 0.84);
    const radius = 1.8 + rand() * 3;
    context.beginPath();
    context.fillStyle = rand() > 0.88 ? 'rgba(255, 188, 132, 0.95)' : 'rgba(222, 250, 255, 0.98)';
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
  }
  const blocks = 3 + Math.floor(rand() * 3);
  for (let i = 0; i < blocks; i += 1) {
    const w = size * (0.08 + rand() * 0.1);
    const h = size * (0.045 + rand() * 0.07);
    const x = size * (0.14 + rand() * 0.58);
    const y = size * (0.14 + rand() * 0.58);
    context.fillStyle = 'rgba(6, 24, 46, 0.42)';
    context.fillRect(x, y, w, h);
    context.strokeStyle = 'rgba(176, 240, 255, 0.9)';
    context.lineWidth = 1.5;
    context.strokeRect(x, y, w, h);
  }
}

function circuitTexture(renderer, seed, quality) {
  const size = quality === 'low' ? 256 : 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  drawCircuit(canvas.getContext('2d'), size, mulberry32(seed));
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  texture.needsUpdate = true;
  return texture;
}

function glowMaterial(color) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uIntensity: { value: 0.8 },
      uColor: { value: new THREE.Color(color) },
    },
    vertexShader: haloVertex,
    fragmentShader: haloFragment,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
}

export function createCube(record, index, context) {
  const { renderer, envMap, quality, geos } = context;
  const seed = hashSeed(record.ciphertext || record.id);
  const outer = new THREE.Group();
  const spin = new THREE.Group();
  outer.add(spin);

  const shell = new THREE.ShaderMaterial({
    uniforms: {
      uEnv: { value: envMap },
      uIntensity: { value: 1 },
      uColor: { value: new THREE.Color('#8feaff') },
    },
    vertexShader: shellVertex,
    fragmentShader: shellFragment,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    side: quality === 'low' ? THREE.FrontSide : THREE.DoubleSide,
  });

  const panels = PANEL_SPECS.map((spec) => {
    const mesh = new THREE.Mesh(geos.panel, shell);
    mesh.position.set(spec.pos[0], spec.pos[1], spec.pos[2]);
    mesh.rotation.set(spec.rot[0], spec.rot[1], spec.rot[2]);
    mesh.userData.base = { x: spec.pos[0], y: spec.pos[1], z: spec.pos[2] };
    mesh.userData.baseRot = { x: spec.rot[0], y: spec.rot[1], z: spec.rot[2] };
    mesh.userData.normal = { x: spec.normal[0], y: spec.normal[1], z: spec.normal[2] };
    mesh.raycast = () => {};
    spin.add(mesh);
    return mesh;
  });

  const edge = new THREE.LineSegments(geos.edges, new THREE.LineBasicMaterial({
    color: 0xe7f8ff,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
    fog: false,
  }));
  edge.raycast = () => {};
  spin.add(edge);

  const innerEdge = new THREE.LineSegments(geos.innerEdges, new THREE.LineBasicMaterial({
    color: 0x79e7ff,
    transparent: true,
    opacity: 0.38,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
    fog: false,
  }));
  innerEdge.raycast = () => {};
  spin.add(innerEdge);

  const circuitCount = quality === 'low' ? 2 : 3;
  const circuitOffsets = [
    { pos: [0, 0, 0.18], rot: [0, 0, 0] },
    { pos: [0, 0, -0.2], rot: [0, Math.PI, 0] },
    { pos: [0.2, 0, 0], rot: [0, Math.PI / 2, 0] },
  ];
  const circuits = [];
  const circuitMaterials = [];
  for (let i = 0; i < circuitCount; i += 1) {
    const texture = circuitTexture(renderer, seed + i * 97, quality);
    const material = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: texture },
        uTime: { value: 0 },
        uIntensity: { value: 0.9 },
        uPhase: { value: index * 0.7 + i },
      },
      vertexShader: circuitVertex,
      fragmentShader: circuitFragment,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geos.circuit, material);
    const offset = circuitOffsets[i];
    mesh.position.set(offset.pos[0], offset.pos[1], offset.pos[2]);
    mesh.rotation.set(offset.rot[0], offset.rot[1], offset.rot[2]);
    mesh.scale.setScalar(i === 1 ? 0.82 : 1);
    mesh.raycast = () => {};
    mesh.renderOrder = 3;
    spin.add(mesh);
    circuits.push(mesh);
    circuitMaterials.push(material);
  }

  const coreMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0.85 },
      uPhase: { value: index * 1.3 },
    },
    vertexShader: coreVertex,
    fragmentShader: coreFragment,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const core = new THREE.Mesh(geos.core, coreMaterial);
  core.raycast = () => {};
  spin.add(core);

  const haloMat = glowMaterial('#b7f4ff');
  const halo = new THREE.Mesh(geos.halo, haloMat);
  halo.raycast = () => {};
  spin.add(halo);

  const motePositions = [];
  const moteRand = mulberry32(seed ^ 0x9e3779b9);
  const moteCount = quality === 'low' ? 8 : 16;
  for (let i = 0; i < moteCount; i += 1) {
    motePositions.push((moteRand() - 0.5) * 0.55, (moteRand() - 0.5) * 0.55, (moteRand() - 0.5) * 0.55);
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.Float32BufferAttribute(motePositions, 3));
  const motes = new THREE.Points(moteGeo, new THREE.PointsMaterial({
    color: 0xd9f7ff,
    size: 0.028,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
    sizeAttenuation: true,
    fog: false,
  }));
  motes.raycast = () => {};
  spin.add(motes);

  const shards = [];
  if (quality === 'high') {
    const shardMat = new THREE.MeshBasicMaterial({
      color: 0xe9f8ff,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
      fog: false,
    });
    for (let i = 0; i < 6; i += 1) {
      const shard = new THREE.Mesh(geos.shard, shardMat);
      const angle = (i / 6) * Math.PI * 2;
      shard.position.set(Math.cos(angle) * 0.32, Math.sin(angle * 1.7) * 0.16, Math.sin(angle) * 0.32);
      shard.scale.setScalar(0.07);
      shard.userData.base = shard.position.clone();
      shard.raycast = () => {};
      spin.add(shard);
      shards.push(shard);
    }
  }

  const ringMaterial = () => new THREE.MeshBasicMaterial({
    color: 0xd7f6ff,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
    fog: false,
  });
  const ring = new THREE.Mesh(geos.ring, ringMaterial());
  ring.rotation.x = Math.PI / 2;
  ring.visible = false;
  ring.raycast = () => {};
  spin.add(ring);
  const ringB = new THREE.Mesh(geos.ring, ringMaterial());
  ringB.rotation.x = Math.PI / 2.6;
  ringB.visible = false;
  ringB.raycast = () => {};
  spin.add(ringB);

  const scan = new THREE.Mesh(geos.scan, new THREE.MeshBasicMaterial({
    color: 0xeaf9ff,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
    fog: false,
  }));
  scan.visible = false;
  scan.raycast = () => {};
  spin.add(scan);

  const pick = new THREE.Mesh(
    geos.pick,
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  pick.userData.id = record.id;
  outer.add(pick);

  outer.visible = false;
  outer.scale.setScalar(0.001);

  const speed = 0.26 + (seed % 100) / 280;
  const spinSpeed = ((seed % 2 === 0) ? 1 : -1) * (0.07 + (seed % 40) / 500);
  const phase = (seed % 628) / 100;
  const base = new THREE.Vector3();
  const anchor = new THREE.Vector3();

  const cube = {
    id: record.id,
    outer,
    spin,
    base,
    hoverTarget: 0,
    hover: 0,
    dimTarget: 0,
    dim: 0,
    boost: 0,
    revealed: false,
    state: 'encrypted',
    locked: false,
    lockedFloat: false,
    getAnchor(target = anchor) {
      target.copy(outer.position);
      target.y += 0.78;
      return target;
    },
    setHover(value) {
      this.hoverTarget = value;
    },
    setDim(value) {
      this.dimTarget = value;
    },
    markDiscovered() {
      this.revealed = true;
    },
    appear(order, discovered, reduced) {
      this.revealed = discovered;
      this.state = discovered ? 'revealed' : 'encrypted';
      outer.visible = true;
      if (reduced) {
        outer.scale.setScalar(1);
        return;
      }
      gsap.fromTo(outer.scale, { x: 0.35, y: 0.35, z: 0.35 }, {
        x: 1,
        y: 1,
        z: 1,
        duration: 1.25,
        delay: 0.55 + order * 0.07,
        ease: 'power3.out',
      });
    },
    energize(reduced) {
      const duration = reduced ? 0.2 : 0.65;
      return gsap.timeline({ paused: true })
        .to(this, { boost: 1.25, duration, ease: 'power2.out' }, 0)
        .to(scan.position, { y: 0.55, duration: reduced ? 0.25 : 0.9, ease: 'power1.inOut' }, 0)
        .fromTo(scan.material, { opacity: 0 }, { opacity: 0.9, duration: 0.15 }, 0)
        .set(scan, { visible: true }, 0);
    },
    open(reduced) {
      this.state = 'opening';
      this.locked = true;
      const duration = reduced ? 0.32 : 1.15;
      const tl = gsap.timeline({ paused: true });
      panels.forEach((panel, panelIndex) => {
        const normal = panel.userData.normal;
        tl.to(panel.position, {
          x: panel.userData.base.x + normal.x * 0.46,
          y: panel.userData.base.y + normal.y * 0.46,
          z: panel.userData.base.z + normal.z * 0.46,
          duration,
          ease: 'power3.inOut',
        }, panelIndex * 0.03);
        tl.to(panel.rotation, {
          x: panel.userData.baseRot.x + normal.y * 0.2,
          y: panel.userData.baseRot.y + normal.x * 0.16,
          z: panel.userData.baseRot.z + (panelIndex % 2 ? 0.14 : -0.14),
          duration,
          ease: 'power3.inOut',
        }, 0);
      });
      shards.forEach((shard) => {
        tl.to(shard.position, {
          x: shard.userData.base.x * 2.5,
          y: shard.userData.base.y * 2.5,
          z: shard.userData.base.z * 2.5,
          duration,
          ease: 'power2.inOut',
        }, 0);
        tl.to(shard.rotation, { x: 1.2, y: 0.8, duration, ease: 'power2.inOut' }, 0);
      });
      circuits.forEach((mesh) => {
        tl.to(mesh.scale, {
          x: mesh.scale.x * 1.12,
          y: mesh.scale.y * 1.12,
          z: mesh.scale.z * 1.12,
          duration,
          ease: 'power2.inOut',
        }, 0);
      });
      tl.to(edge.material, { opacity: 0.2, duration: duration * 0.6 }, 0);
      tl.to(spin.rotation, { x: 0.22, y: 0.55, z: 0.02, duration, ease: 'power3.inOut' }, 0);
      return tl;
    },
    pulse() {
      ring.visible = true;
      ringB.visible = true;
      ring.scale.setScalar(0.25);
      ringB.scale.setScalar(0.2);
      gsap.fromTo(ring.material, { opacity: 0.95 }, { opacity: 0, duration: 1.15, ease: 'power2.out' });
      gsap.fromTo(ring.scale, { x: 0.3, y: 0.3, z: 0.3 }, { x: 2.1, y: 2.1, z: 2.1, duration: 1.15, ease: 'power2.out' });
      gsap.fromTo(ringB.material, { opacity: 0.7 }, { opacity: 0, duration: 1.35, delay: 0.12, ease: 'power2.out' });
      gsap.fromTo(ringB.scale, { x: 0.2, y: 0.2, z: 0.2 }, { x: 2.5, y: 2.5, z: 2.5, duration: 1.35, delay: 0.12, ease: 'power2.out' });
    },
    close(reduced) {
      const duration = reduced ? 0.3 : 0.95;
      gsap.killTweensOf([ring.material, ring.scale, ringB.material, ringB.scale]);
      const tl = gsap.timeline({
        paused: true,
        onComplete: () => {
          this.locked = false;
          this.state = this.revealed ? 'revealed' : 'encrypted';
          scan.visible = false;
          scan.material.opacity = 0;
          scan.position.y = -0.55;
        },
      });
      panels.forEach((panel, panelIndex) => {
        tl.to(panel.position, { ...panel.userData.base, duration, ease: 'power3.inOut' }, panelIndex * 0.02);
        tl.to(panel.rotation, { ...panel.userData.baseRot, duration, ease: 'power3.inOut' }, 0);
      });
      shards.forEach((shard) => {
        tl.to(shard.position, {
          x: shard.userData.base.x,
          y: shard.userData.base.y,
          z: shard.userData.base.z,
          duration,
          ease: 'power3.inOut',
        }, 0);
        tl.to(shard.rotation, { x: 0, y: 0, z: 0, duration }, 0);
      });
      circuits.forEach((mesh, meshIndex) => {
        const scale = meshIndex === 1 ? 0.82 : 1;
        tl.to(mesh.scale, { x: scale, y: scale, z: scale, duration, ease: 'power2.inOut' }, 0);
      });
      tl.to(edge.material, { opacity: 0.9, duration }, 0);
      tl.to(this, { boost: 0, duration }, 0);
      tl.to(scan.material, { opacity: 0, duration: duration * 0.4 }, 0);
      return tl;
    },
    prepareFinale() {
      this.locked = true;
      this.lockedFloat = true;
    },
    update(time, dt) {
      this.hover += (this.hoverTarget - this.hover) * Math.min(1, dt * 6);
      this.dim += (this.dimTarget - this.dim) * Math.min(1, dt * 4);
      if (!this.lockedFloat) {
        const bob = Math.sin(time * speed + phase) * 0.11;
        const sway = Math.cos(time * speed * 0.7 + phase) * 0.04;
        outer.position.set(base.x + sway, base.y + bob, base.z + this.hover * 0.14);
      } else {
        outer.position.copy(base);
      }
      if (!this.locked) {
        const rate = this.revealed ? 0.35 : 1;
        spin.rotation.y += dt * spinSpeed * rate;
        spin.rotation.x += dt * spinSpeed * 0.32 * rate;
      }
      motes.rotation.y = time * 0.35 + phase;
      halo.lookAt(context.camera.position);
      const resolved = this.revealed ? 1.15 : 0.82;
      const intensity = (resolved + this.hover * 0.62 + this.boost) * (1 - this.dim * 0.72);
      shell.uniforms.uIntensity.value = intensity;
      coreMaterial.uniforms.uIntensity.value = intensity * 1.15;
      coreMaterial.uniforms.uTime.value = time;
      haloMat.uniforms.uIntensity.value = 0.22 + intensity * 0.28;
      circuitMaterials.forEach((material) => {
        material.uniforms.uIntensity.value = 1.15 + intensity * 0.65;
        material.uniforms.uTime.value = time;
      });
      edge.material.opacity = (this.revealed ? 0.95 : 0.72) * (1 - this.dim * 0.55) + this.hover * 0.2;
      if (this.state === 'revealed' && !this.locked) {
        ring.visible = true;
        ring.scale.setScalar(1.05);
        ring.material.opacity += (0.55 - ring.material.opacity) * 0.08;
        ring.rotation.z += dt * 0.25;
      }
    },
    resetVisual() {
      gsap.killTweensOf([
        outer.scale, outer.position, spin.rotation, spin.scale, this,
        edge.material, scan.material, scan.position, ring.material, ring.scale, ringB.material, ringB.scale,
      ]);
      panels.forEach((panel) => {
        gsap.killTweensOf([panel.position, panel.rotation]);
        panel.position.set(panel.userData.base.x, panel.userData.base.y, panel.userData.base.z);
        panel.rotation.set(panel.userData.baseRot.x, panel.userData.baseRot.y, panel.userData.baseRot.z);
      });
      shards.forEach((shard) => {
        gsap.killTweensOf([shard.position, shard.rotation]);
        shard.position.copy(shard.userData.base);
        shard.rotation.set(0, 0, 0);
      });
      circuits.forEach((mesh, meshIndex) => {
        gsap.killTweensOf(mesh.scale);
        const scale = meshIndex === 1 ? 0.82 : 1;
        mesh.scale.setScalar(scale);
      });
      this.revealed = false;
      this.state = 'encrypted';
      this.locked = false;
      this.lockedFloat = false;
      this.hover = 0;
      this.hoverTarget = 0;
      this.dim = 0;
      this.dimTarget = 0;
      this.boost = 0;
      ring.visible = false;
      ring.material.opacity = 0;
      ringB.visible = false;
      ringB.material.opacity = 0;
      scan.visible = false;
      scan.material.opacity = 0;
      scan.position.y = -0.55;
      edge.material.opacity = 0.9;
      outer.visible = false;
      outer.scale.setScalar(0.001);
      spin.rotation.set(0, 0, 0);
    },
  };

  return cube;
}

export function createSharedGeometries(quality) {
  const segments = quality === 'low' ? 14 : 28;
  return {
    panel: new THREE.PlaneGeometry(1, 1),
    circuit: new THREE.PlaneGeometry(0.86, 0.86),
    core: new THREE.SphereGeometry(0.09, segments, Math.max(12, segments - 6)),
    edges: new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)),
    innerEdges: new THREE.EdgesGeometry(new THREE.BoxGeometry(0.64, 0.64, 0.64)),
    shard: new THREE.BoxGeometry(1, 1, 1),
    ring: new THREE.TorusGeometry(0.58, 0.008, 8, 64),
    scan: new THREE.PlaneGeometry(0.92, 0.035),
    halo: new THREE.PlaneGeometry(0.38, 0.38),
    pick: new THREE.BoxGeometry(1.12, 1.12, 1.12),
  };
}
