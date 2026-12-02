import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import gsap from 'gsap';
import { RECORDS } from '../crypto.js';
import { clamp, playTimeline } from '../util.js';
import { detectQuality, particleCountFor, pixelRatioFor } from '../quality.js';
import {
  LAYOUTS,
  cameraFor,
  finaleCamera,
  formationSlots,
  introCamera,
  layoutCategory,
} from './layout.js';
import { createEnvironment } from './environment.js';
import { createParticles } from './particles.js';
import { createCube, createSharedGeometries } from './cubes.js';
import { createLinks } from './lines.js';

export function createWebGLRealm(canvas) {
  const tier = detectQuality();
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: tier !== 'low',
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.setClearColor(0x02050d, 1);
  if (renderer.debug) {
    renderer.debug.onShaderError = (gl, _program, vertexShader, fragmentShader) => {
      console.error(gl.getShaderInfoLog(vertexShader));
      console.error(gl.getShaderInfoLog(fragmentShader));
    };
  }
  renderer.setPixelRatio(pixelRatioFor(tier));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 80);
  const environment = createEnvironment(scene, renderer, tier);
  const particles = createParticles(particleCountFor(tier));
  scene.add(particles.points);
  const links = createLinks(scene);
  const geos = createSharedGeometries(tier);
  const context = { renderer, envMap: environment.envMap, quality: tier, geos, camera };
  const cubes = new Map();
  const order = [];
  RECORDS.forEach((record, index) => {
    const cube = createCube(record, index, context);
    cubes.set(record.id, cube);
    order.push(cube);
    scene.add(cube.outer);
  });

  let composer = null;
  let bloom = null;
  if (tier !== 'low') {
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    const target = new THREE.WebGLRenderTarget(size.x, size.y, {
      type: THREE.HalfFloatType,
      samples: tier === 'high' ? 2 : 0,
    });
    composer = new EffectComposer(renderer, target);
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), tier === 'high' ? 0.22 : 0.16, 0.32, 0.94);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
  }

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const baseCam = new THREE.Vector3();
  const look = new THREE.Vector3();
  const lookLive = new THREE.Vector3();
  const parallax = new THREE.Vector2();
  const drag = new THREE.Vector2();
  const projected = new THREE.Vector3();
  const pickList = order.map((cube) => cube.outer.children.find((child) => child.userData.id));

  let category = 'wide';
  let mode = 'explore';
  let cinematic = false;
  let holdLayout = false;
  let pendingCategory = null;
  let hoverId = null;
  let activeId = null;
  let discovered = new Set();
  let dragging = false;
  let down = null;
  let handlers = {};
  let time = 0;
  let frames = 0;
  let fpsWindow = 0;
  let downgraded = false;
  const finePointer = window.matchMedia('(pointer: fine)').matches;

  function applyCategory(next, animate) {
    category = next;
    const layout = LAYOUTS[category];
    order.forEach((cube, index) => {
      const position = mode === 'finale' ? formationSlots(category)[index] : layout[index];
      if (animate && !cinematic) {
        gsap.to(cube.base, { x: position[0], y: position[1], z: position[2], duration: 0.8, ease: 'power2.inOut' });
      } else {
        cube.base.set(position[0], position[1], position[2]);
      }
    });
    const pose = mode === 'finale' ? finaleCamera(category) : (cinematic ? null : cameraFor(category));
    if (pose && !cinematic) {
      if (animate) {
        gsap.to(baseCam, { x: pose.pos[0], y: pose.pos[1], z: pose.pos[2], duration: 0.8, ease: 'power2.inOut' });
        gsap.to(look, { x: pose.look[0], y: pose.look[1], z: pose.look[2], duration: 0.8, ease: 'power2.inOut' });
      } else {
        baseCam.set(pose.pos[0], pose.pos[1], pose.pos[2]);
        look.set(pose.look[0], pose.look[1], pose.look[2]);
      }
    }
    const portalPose = introCamera(category);
    environment.placePortal(portalPose.pos[2] - 4.8);
  }

  function resize() {
    const width = window.innerWidth;
    const height = Math.max(1, window.innerHeight);
    const aspect = width / height;
    const next = layoutCategory(aspect);
    camera.aspect = aspect;
    camera.fov = cameraFor(next).fov;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(pixelRatioFor(downgraded ? 'medium' : tier));
    renderer.setSize(width, height, false);
    composer?.setSize(width, height);
    particles.uniforms.uPixelRatio.value = renderer.getPixelRatio();
    if (next !== category) {
      if (holdLayout) pendingCategory = next;
      else applyCategory(next, mode === 'explore');
    }
  }

  function project(cube) {
    projected.copy(cube.outer.position);
    projected.y += 0.72;
    projected.project(camera);
    if (projected.z > 1) return null;
    const rect = canvas.getBoundingClientRect();
    return {
      x: (projected.x * 0.5 + 0.5) * rect.width + rect.left,
      y: (-projected.y * 0.5 + 0.5) * rect.height + rect.top,
    };
  }

  function pick(clientX, clientY, radius) {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(pickList, false)[0];
    if (hit?.object.userData.id) return hit.object.userData.id;
    let best = null;
    let min = radius;
    order.forEach((cube) => {
      const point = project(cube);
      if (!point) return;
      const distance = Math.hypot(point.x - clientX, point.y - clientY);
      if (distance < min) {
        min = distance;
        best = cube.id;
      }
    });
    return best;
  }

  function onPointerDown(event) {
    if (event.button !== undefined && event.button !== 0) return;
    down = { x: event.clientX, y: event.clientY };
    dragging = false;
    canvas.setPointerCapture?.(event.pointerId);
  }

  function onPointerMove(event) {
    const rect = canvas.getBoundingClientRect();
    const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    if (down && !cinematic) {
      const travel = Math.hypot(event.clientX - down.x, event.clientY - down.y);
      if (travel > 8) dragging = true;
      if (dragging) {
        drag.x = clamp(-(event.clientX - down.x) * 0.0045, -1.15, 1.15);
        drag.y = clamp((event.clientY - down.y) * 0.0032, -0.65, 0.65);
      }
    }
    if (!dragging && finePointer && mode === 'explore' && !cinematic) {
      pointer.x = nx;
      pointer.y = ny;
      const id = pick(event.clientX, event.clientY, 120);
      if (id !== hoverId) {
        hoverId = id;
        handlers.onHover?.(id);
      }
    }
  }

  function onPointerUp(event) {
    const wasDragging = dragging;
    down = null;
    dragging = false;
    if (!wasDragging && mode === 'explore' && !cinematic) {
      const id = pick(event.clientX, event.clientY, 70);
      if (id) handlers.onSelect?.(id);
    }
  }

  function onPointerLeave() {
    if (!down) {
      hoverId = null;
      handlers.onHover?.(null);
    }
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointerleave', onPointerLeave);
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    handlers.onContextLost?.();
  });

  resize();
  const intro = introCamera(category);
  baseCam.set(intro.pos[0], intro.pos[1], intro.pos[2]);
  look.set(intro.look[0], intro.look[1], intro.look[2]);
  applyCategory(category, false);
  baseCam.set(intro.pos[0], intro.pos[1], intro.pos[2]);
  look.set(intro.look[0], intro.look[1], intro.look[2]);

  function poseOf(id) {
    return order.find((cube) => cube.id === id);
  }

  function moveCamera(pose, duration, token) {
    cinematic = true;
    const timeline = gsap.timeline({ paused: true });
    timeline.to(baseCam, { x: pose.pos[0], y: pose.pos[1], z: pose.pos[2], duration, ease: 'power3.inOut' }, 0);
    timeline.to(look, { x: pose.look[0], y: pose.look[1], z: pose.look[2], duration, ease: 'power3.inOut' }, 0);
    return playTimeline(timeline, token);
  }

  return {
    kind: 'webgl',
    ready: Promise.resolve(),
    connect(next) {
      handlers = next;
    },
    resize,
    setDiscovered(ids) {
      discovered = new Set(ids);
    },
    setActiveId(id) {
      activeId = id;
    },
    getHoverId() {
      return hoverId || activeId;
    },
    getAnchor() {
      const id = hoverId || activeId;
      const cube = id ? cubes.get(id) : null;
      if (!cube || mode !== 'explore' || cinematic) return null;
      return project(cube);
    },
    boot() {
      gsap.to(environment.portalOpen, { value: 0.2, duration: 2.2, ease: 'power1.out' });
      gsap.to(particles.uniforms.uOpacity, { value: 0.42, duration: 2.4, ease: 'power1.out' });
    },
    async enter({ reduced, token }) {
      mode = 'explore';
      holdLayout = true;
      cinematic = true;
      const pose = cameraFor(category);
      gsap.to(environment.portalOpen, { value: 1, duration: reduced ? 0.35 : 1.25, ease: 'power2.inOut' });
      gsap.to(environment.floorOpacity, { value: 1, duration: reduced ? 0.4 : 2.2, ease: 'power1.out' });
      gsap.to(particles.uniforms.uRush, { value: reduced ? 0.2 : 1, duration: 0.45 });
      order.forEach((cube, index) => cube.appear(index, discovered.has(cube.id), reduced));
      const status = await moveCamera({ pos: pose.pos, look: pose.look }, reduced ? 0.45 : 2.75, token);
      gsap.to(environment.portalOpen, { value: 0, duration: 0.7, ease: 'power2.in' });
      gsap.to(particles.uniforms.uRush, { value: 0.16, duration: 1.1 });
      cinematic = false;
      holdLayout = false;
      parallax.set(0, 0);
      drag.set(0, 0);
      if (pendingCategory) {
        const next = pendingCategory;
        pendingCategory = null;
        applyCategory(next, true);
      }
      return status;
    },
    async moveTo(id, { reduced, revisit, token }) {
      const cube = poseOf(id);
      if (!cube) return 'abort';
      holdLayout = true;
      mode = 'focus';
      order.forEach((item) => item.setDim(item.id === id ? 0 : 1));
      cube.setHover(1);
      const origin = cube.base;
      const distance = category === 'tall' ? 2.7 : 2.9;
      baseCam.x += parallax.x + drag.x;
      baseCam.y += parallax.y + drag.y;
      parallax.set(0, 0);
      drag.set(0, 0);
      cinematic = true;
      const duration = reduced ? 0.35 : (revisit ? 1.05 : 1.7);
      const timeline = gsap.timeline({ paused: true });
      timeline.to(baseCam, {
        x: origin.x * 0.12,
        y: origin.y - 0.05,
        z: origin.z + distance,
        duration,
        ease: 'power3.inOut',
      }, 0);
      timeline.to(look, {
        x: origin.x,
        y: origin.y + 0.02,
        z: origin.z,
        duration,
        ease: 'power3.inOut',
      }, 0);
      return playTimeline(timeline, token);
    },
    energize(id, { reduced }) {
      return poseOf(id)?.energize(reduced) ?? gsap.timeline({ paused: true });
    },
    open(id, { reduced }) {
      return poseOf(id)?.open(reduced) ?? gsap.timeline({ paused: true });
    },
    pulse(id) {
      poseOf(id)?.pulse();
    },
    close(id, { reduced }) {
      return poseOf(id)?.close(reduced) ?? gsap.timeline({ paused: true });
    },
    markDiscovered(id) {
      discovered.add(id);
      cubes.get(id)?.markDiscovered();
    },
    async returnCamera({ reduced, token }) {
      order.forEach((cube) => {
        cube.setDim(0);
        cube.setHover(0);
      });
      const pose = cameraFor(category);
      const status = await moveCamera({ pos: pose.pos, look: pose.look }, reduced ? 0.35 : 1.45, token);
      cinematic = false;
      holdLayout = false;
      mode = 'explore';
      if (pendingCategory) {
        const next = pendingCategory;
        pendingCategory = null;
        applyCategory(next, true);
      }
      return status;
    },
    async finale({ reduced, token, onWave }) {
      mode = 'finale';
      cinematic = true;
      holdLayout = true;
      links.setMode('core');
      const slots = formationSlots(category);
      const pose = finaleCamera(category);
      const duration = reduced ? 0.55 : 2.7;
      const timeline = gsap.timeline({ paused: true });
      order.forEach((cube, index) => {
        cube.prepareFinale();
        cube.setDim(0);
        timeline.to(cube.base, {
          x: slots[index][0],
          y: slots[index][1],
          z: slots[index][2],
          duration,
          ease: 'power3.inOut',
        }, index * (reduced ? 0.02 : 0.05));
        timeline.to(cube.spin.rotation, { x: 0.16, y: 0.38, z: 0, duration, ease: 'power3.inOut' }, index * 0.04);
      });
      timeline.to(baseCam, { x: pose.pos[0], y: pose.pos[1], z: pose.pos[2], duration: duration + 0.2, ease: 'power3.inOut' }, 0.1);
      timeline.to(look, { x: pose.look[0], y: pose.look[1], z: pose.look[2], duration: duration + 0.2, ease: 'power3.inOut' }, 0.1);
      timeline.to(particles.uniforms.uConverge, { value: reduced ? 0.35 : 0.82, duration, ease: 'power2.inOut' }, 0);
      timeline.add(() => {
        environment.showCore();
        onWave?.();
      }, reduced ? 0.35 : duration * 0.7);
      return playTimeline(timeline, token);
    },
    highlight(id) {
      const cube = cubes.get(id);
      if (!cube) return;
      cube.pulse();
    },
    reset(token) {
      mode = 'explore';
      holdLayout = false;
      pendingCategory = null;
      discovered = new Set();
      hoverId = null;
      activeId = null;
      links.reset();
      environment.reset();
      particles.uniforms.uConverge.value = 0;
      particles.uniforms.uRush.value = 0.04;
      particles.uniforms.uOpacity.value = 0.35;
      order.forEach((cube) => cube.resetVisual());
      const introPose = introCamera(category);
      environment.placePortal(introPose.pos[2] - 4.8);
      cinematic = true;
      const timeline = gsap.timeline({ paused: true });
      timeline.to(baseCam, {
        x: introPose.pos[0], y: introPose.pos[1], z: introPose.pos[2], duration: 0.8, ease: 'power2.inOut',
      }, 0);
      timeline.to(look, {
        x: introPose.look[0], y: introPose.look[1], z: introPose.look[2], duration: 0.8, ease: 'power2.inOut',
      }, 0);
      return playTimeline(timeline, token).then((status) => {
        cinematic = false;
        gsap.to(environment.portalOpen, { value: 0.2, duration: 0.8 });
        return status;
      });
    },
    update(dt) {
      time += dt;
      frames += 1;
      fpsWindow += dt;
      if (!downgraded && tier === 'high' && fpsWindow > 2.4 && frames / fpsWindow < 38) {
        downgraded = true;
        particles.uniforms.uKeep.value = 0.55;
        if (bloom) bloom.strength = 0.18;
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.15));
        resize();
      }
      if (fpsWindow > 2.4) {
        frames = 0;
        fpsWindow = 0;
      }
      environment.setEnergy(discovered.size / 9);
      environment.update(time);
      particles.update(time);
      if (!cinematic && mode === 'explore') {
        const targetX = pointer.x * 0.42;
        const targetY = pointer.y * 0.2;
        parallax.x += (targetX - parallax.x) * 0.045;
        parallax.y += (targetY - parallax.y) * 0.045;
        if (!down) {
          drag.x += (0 - drag.x) * 0.012;
          drag.y += (0 - drag.y) * 0.012;
        }
      }
      const ox = cinematic ? 0 : parallax.x + drag.x;
      const oy = cinematic ? 0 : parallax.y + drag.y;
      camera.position.set(baseCam.x + ox, baseCam.y + oy, baseCam.z);
      lookLive.set(look.x + ox * 0.25, look.y + oy * 0.25, look.z);
      camera.lookAt(lookLive);
      const focusId = hoverId || activeId;
      order.forEach((cube) => {
        const hovered = mode === 'explore' && !cinematic && cube.id === focusId;
        if (mode === 'explore') cube.setHover(hovered ? 1 : 0);
        cube.update(time, dt);
      });
      links.update(cubes, discovered);
      const exposure = 1.02 + (discovered.size / 9) * 0.16;
      renderer.toneMappingExposure += (exposure - renderer.toneMappingExposure) * 0.03;
      if (composer) composer.render();
      else renderer.render(scene, camera);
    },
  };
}
