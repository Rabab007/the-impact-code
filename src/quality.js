const MOTION_KEY = 'paic-impact-motion';

export function hasWebGL() {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

export function detectQuality() {
  const params = new URLSearchParams(location.search);
  const forced = params.get('quality');
  if (forced === 'low' || forced === 'medium' || forced === 'high') return forced;

  const cores = navigator.hardwareConcurrency || 8;
  const memory = navigator.deviceMemory || 8;
  const small = Math.min(window.innerWidth, window.innerHeight) < 760;
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  const saveData = navigator.connection?.saveData;
  let tier = 'high';
  if (coarse || small || cores <= 4 || memory <= 4 || saveData) tier = 'medium';
  if ((coarse && small && (cores <= 4 || memory <= 4)) || memory <= 2) tier = 'low';
  return tier;
}

export function detectReduced() {
  const params = new URLSearchParams(location.search);
  if (params.get('motion') === 'reduce') return true;
  if (params.get('motion') === 'full') return false;
  try {
    const stored = localStorage.getItem(MOTION_KEY);
    if (stored === 'reduce') return true;
    if (stored === 'full') return false;
  } catch {
    /* Follow the system preference when storage is blocked. */
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function storeReduced(reduced) {
  try {
    localStorage.setItem(MOTION_KEY, reduced ? 'reduce' : 'full');
  } catch {
    /* Preference still applies for this visit. */
  }
}

export function pixelRatioFor(tier) {
  const dpr = window.devicePixelRatio || 1;
  if (tier === 'low') return Math.min(dpr, 1);
  if (tier === 'medium') return Math.min(dpr, 1.3);
  return Math.min(dpr, 1.6);
}

export function particleCountFor(tier) {
  if (tier === 'low') return 280;
  if (tier === 'medium') return 700;
  return 1400;
}
