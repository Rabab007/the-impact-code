import gsap from 'gsap';
import { RECORDS } from './crypto.js';
import { playTimeline, wait } from './util.js';
import { layoutCategory } from './scene/layout.js';

const SPOTS = {
  wide: [[16, 40], [33, 32], [50, 28], [67, 32], [84, 40], [24, 64], [42, 70], [58, 68], [76, 62]],
  square: [[22, 34], [50, 28], [78, 34], [18, 58], [40, 66], [62, 64], [84, 58], [50, 48], [50, 84]],
  tall: [[28, 22], [50, 18], [72, 22], [26, 46], [50, 42], [74, 46], [28, 70], [50, 66], [72, 70]],
};

export function createFallback() {
  const root = document.createElement('div');
  root.id = 'fallback';
  const dust = document.createElement('canvas');
  dust.className = 'dust';
  const space = document.createElement('div');
  space.className = 'dom-space';
  root.append(dust, space);
  document.body.append(root);

  const cards = new Map();
  RECORDS.forEach((record) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'dom-card';
    button.dataset.id = record.id;
    button.setAttribute('aria-label', 'بصمة مشفّرة');
    const core = document.createElement('span');
    core.className = 'dom-core';
    button.append(core);
    space.append(button);
    cards.set(record.id, button);
  });

  const ctx = dust.getContext('2d');
  const motes = Array.from({ length: 80 }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: Math.random() * 1.6 + 0.4,
    v: 0.00008 + Math.random() * 0.00025,
  }));

  let handlers = {};
  let discovered = new Set();
  let hoverId = null;
  let activeId = null;
  let mode = 'explore';
  let category = 'wide';

  function layout() {
    category = layoutCategory(window.innerWidth / Math.max(1, window.innerHeight));
    const spots = SPOTS[category];
    const size = category === 'tall' ? 88 : category === 'square' ? 104 : 118;
    [...cards.values()].forEach((card, index) => {
      if (mode === 'finale') return;
      const spot = spots[index];
      card.style.setProperty('--s', `${size}px`);
      card.style.left = `${spot[0]}%`;
      card.style.top = `${spot[1]}%`;
    });
    dust.width = window.innerWidth;
    dust.height = window.innerHeight;
  }

  function shortTimeline(seconds) {
    return gsap.timeline({ paused: true }).to({}, { duration: seconds });
  }

  cards.forEach((card, id) => {
    card.addEventListener('pointerenter', () => {
      if (mode !== 'explore') return;
      hoverId = id;
      handlers.onHover?.(id);
    });
    card.addEventListener('pointerleave', () => {
      if (hoverId === id) {
        hoverId = null;
        handlers.onHover?.(null);
      }
    });
    card.addEventListener('click', () => handlers.onSelect?.(id));
  });

  layout();

  return {
    kind: 'dom',
    ready: Promise.resolve(),
    connect(next) {
      handlers = next;
    },
    resize: layout,
    setDiscovered(ids) {
      discovered = new Set(ids);
      cards.forEach((card, id) => card.classList.toggle('is-on', discovered.has(id)));
    },
    setActiveId(id) {
      activeId = id;
      cards.forEach((card, cardId) => card.classList.toggle('is-focus', cardId === id));
    },
    getHoverId() {
      return hoverId || activeId;
    },
    getAnchor() {
      const id = hoverId || activeId;
      const card = id ? cards.get(id) : null;
      if (!card || mode !== 'explore') return null;
      const rect = card.getBoundingClientRect();
      return { x: rect.left + rect.width / 2, y: rect.top };
    },
    boot() {},
    async enter({ reduced }) {
      mode = 'explore';
      root.classList.add('is-in');
      cards.forEach((card, id) => card.classList.toggle('is-on', discovered.has(id)));
      await wait(reduced ? 200 : 700);
      return 'ok';
    },
    async moveTo(id, { reduced, token }) {
      mode = 'focus';
      cards.forEach((card, cardId) => {
        card.classList.toggle('is-dim', cardId !== id);
        card.classList.toggle('is-open', cardId === id);
      });
      return playTimeline(shortTimeline(reduced ? 0.25 : 0.7), token);
    },
    energize(_id, { reduced }) {
      return shortTimeline(reduced ? 0.2 : 0.45);
    },
    open(_id, { reduced }) {
      return shortTimeline(reduced ? 0.25 : 0.7);
    },
    pulse(id) {
      cards.get(id)?.classList.add('is-pulse');
    },
    close(id, { reduced }) {
      const card = cards.get(id);
      const timeline = gsap.timeline({ paused: true });
      timeline.to({}, { duration: reduced ? 0.25 : 0.55 });
      timeline.call(() => {
        card?.classList.remove('is-open', 'is-pulse');
        cards.forEach((item) => item.classList.remove('is-dim'));
        mode = 'explore';
      });
      return timeline;
    },
    markDiscovered(id) {
      discovered.add(id);
      cards.get(id)?.classList.add('is-on');
    },
    async returnCamera({ reduced, token }) {
      mode = 'explore';
      return playTimeline(shortTimeline(reduced ? 0.2 : 0.45), token);
    },
    async finale({ reduced, token, onWave }) {
      mode = 'finale';
      root.classList.add('is-finale');
      const crystal = [[50, 24], [30, 40], [70, 40], [22, 58], [50, 52], [78, 58], [30, 74], [50, 70], [70, 74]];
      [...cards.values()].forEach((card, index) => {
        card.style.left = `${crystal[index][0]}%`;
        card.style.top = `${crystal[index][1]}%`;
      });
      const status = await playTimeline(shortTimeline(reduced ? 0.35 : 1.1), token);
      onWave?.();
      return status;
    },
    highlight(id) {
      cards.forEach((card, cardId) => card.classList.toggle('is-lit', cardId === id));
    },
    async reset(token) {
      mode = 'explore';
      discovered = new Set();
      root.classList.remove('is-finale', 'is-in');
      cards.forEach((card) => card.classList.remove('is-on', 'is-open', 'is-dim', 'is-pulse', 'is-lit', 'is-focus'));
      layout();
      await wait(200, token);
      return 'ok';
    },
    update() {
      if (!ctx) return;
      ctx.clearRect(0, 0, dust.width, dust.height);
      ctx.fillStyle = 'rgba(150, 230, 255, 0.75)';
      motes.forEach((mote) => {
        mote.y -= mote.v;
        if (mote.y < 0) mote.y = 1;
        ctx.beginPath();
        ctx.arc(mote.x * dust.width, mote.y * dust.height, mote.r, 0, Math.PI * 2);
        ctx.fill();
      });
    },
  };
}
