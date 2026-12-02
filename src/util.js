import gsap from 'gsap';

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function asset(path) {
  const base = import.meta.env?.BASE_URL ?? '/';
  return `${base}${path}`;
}

export function hashSeed(text) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function mulberry32(seed) {
  let value = seed >>> 0;
  return () => {
    value += 0x6d2b79f5;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function wait(ms, token) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (status) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      clearInterval(watch);
      resolve(status);
    };
    const timer = setTimeout(() => finish(token?.cancelled ? 'abort' : 'ok'), ms);
    const watch = setInterval(() => {
      if (token?.cancelled) finish('abort');
    }, 40);
  });
}

export function playTimeline(timeline, token) {
  timeline.pause();
  return new Promise((resolve) => {
    let settled = false;
    const finish = (status) => {
      if (settled) return;
      settled = true;
      clearInterval(watch);
      resolve(status);
    };
    const watch = setInterval(() => {
      if (token?.cancelled) {
        timeline.kill();
        finish('abort');
      }
    }, 50);
    timeline.eventCallback('onComplete', () => finish(token?.cancelled ? 'abort' : 'ok'));
    timeline.eventCallback('onInterrupt', () => finish('abort'));
    timeline.play();
  });
}

export function duration(seconds, reduced, factor = 1) {
  if (reduced) return Math.min(0.42, seconds * 0.28);
  return seconds * factor;
}

export function killTweens(targets) {
  gsap.killTweensOf(targets);
}
