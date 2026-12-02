import { copy, countLabel, progressLine } from './content.js';
import { asset } from './util.js';

const ICONS = {
  audio: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10h3l4-3v10l-4-3H4z" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M16 9.5a3.5 3.5 0 0 1 0 5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>',
  muted: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10h3l4-3v10l-4-3H4z" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M16 10l4 4M20 10l-4 4" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>',
  motion: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 15c2-6 4-6 7-6s4 6 7 6" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>',
  still: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>',
  restart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12a7 7 0 1 1-2-4.9" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><path d="M19 5v4h-4" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};

function button(className, label, icon) {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = className;
  el.innerHTML = `${icon ? `<span class="ico">${icon}</span>` : ''}<span class="lbl"></span>`;
  el.querySelector('.lbl').textContent = label;
  return el;
}

export function createUI(root) {
  root.innerHTML = `
    <div class="grain" aria-hidden="true"></div>
    <div class="vignette" aria-hidden="true"></div>
    <div id="ui">
      <a class="skip" href="#members">تخطي إلى البصمات</a>
      <header class="topbar">
        <div class="logos">
          <img class="logo paic" alt="شعار نادي البرمجة والذكاء الاصطناعي — Programming & Artificial Intelligence Club" />
          <img class="logo track" alt="شعار مسار Software Development" />
        </div>
        <div class="actions" id="actions"></div>
      </header>
      <section class="hero" aria-labelledby="title">
        <p class="status" id="status" aria-live="polite"></p>
        <div class="reveal-ready">
          <p class="kicker" lang="en">${copy.experience}</p>
          <h1 id="title" lang="ar">${copy.title}</h1>
          <p class="statement" lang="ar">${copy.opening}</p>
          <p class="statement-en" lang="en">${copy.openingEn}</p>
          <div class="cta">
            <button type="button" class="btn btn-primary" id="start">${copy.start}</button>
            <button type="button" class="btn btn-ghost" id="silent">${copy.silent}</button>
          </div>
          <p class="hash" lang="en">${copy.hashtag}</p>
        </div>
      </section>
      <p class="hint" id="hint" lang="ar">${copy.hint}</p>
      <div class="meter" id="meter">
        <div class="nodes" id="members" role="list" aria-label="البصمات"></div>
        <p class="count" lang="en"><span id="count">00</span> / 09</p>
        <p class="count-ar" id="count-ar" lang="ar"></p>
      </div>
      <button type="button" class="btn btn-primary collective" id="collective">${copy.collective}</button>
      <section class="decode" id="decode" role="dialog" aria-modal="true" aria-labelledby="decode-name" hidden>
        <p class="tech" id="decode-state" lang="en"></p>
        <pre class="hex" id="decode-hex" dir="ltr" lang="en"></pre>
        <div class="name-wrap">
          <h2 class="name" id="decode-name" lang="ar" dir="rtl"></h2>
        </div>
        <p class="sub" id="decode-sub" lang="ar" hidden>${copy.title}</p>
        <p class="error" id="decode-error" lang="ar" hidden></p>
        <button type="button" class="btn btn-primary" id="continue" hidden>${copy.continue}</button>
      </section>
      <section class="finale" id="finale" hidden>
        <p class="kicker" lang="en">${copy.experience}</p>
        <h2 class="finale-title" lang="ar">${copy.finalAr}</h2>
        <p class="statement-en" lang="en">${copy.finalEn}</p>
        <p class="thanks" lang="ar">${copy.thanks}</p>
        <p class="hash" lang="en">${copy.hashtag}</p>
        <ol class="names" id="names"></ol>
        <div class="cta finale-cta">
          <button type="button" class="btn btn-primary" id="review">${copy.review}</button>
          <button type="button" class="btn btn-ghost" id="replay">${copy.replay}</button>
        </div>
      </section>
      <p class="sig" id="sig" dir="ltr" lang="en" aria-hidden="true"></p>
      <div class="sr-only" id="live" aria-live="assertive"></div>
      <div class="lost" id="lost" hidden>
        <p lang="ar">${copy.contextLost}</p>
        <button type="button" class="btn btn-primary" id="lost-action">${copy.contextAction}</button>
      </div>
    </div>
  `;

  const logos = root.querySelectorAll('.logo');
  logos[0].src = asset('logos/paic.png');
  logos[1].src = asset('logos/software-development.png');

  const actions = root.querySelector('#actions');
  const audioBtn = button('icon-btn', 'الصوت', ICONS.muted);
  const motionBtn = button('icon-btn', 'تقليل الحركة', ICONS.motion);
  const restartBtn = button('icon-btn restart', copy.replay, ICONS.restart);
  audioBtn.setAttribute('aria-pressed', 'false');
  motionBtn.setAttribute('aria-pressed', 'false');
  actions.append(audioBtn, motionBtn, restartBtn);

  const statusEl = root.querySelector('#status');
  const members = root.querySelector('#members');
  const countEl = root.querySelector('#count');
  const countAr = root.querySelector('#count-ar');
  const decode = root.querySelector('#decode');
  const decodeState = root.querySelector('#decode-state');
  const decodeHex = root.querySelector('#decode-hex');
  const decodeName = root.querySelector('#decode-name');
  const decodeSub = root.querySelector('#decode-sub');
  const decodeError = root.querySelector('#decode-error');
  const continueBtn = root.querySelector('#continue');
  const finale = root.querySelector('#finale');
  const names = root.querySelector('#names');
  const sig = root.querySelector('#sig');
  const live = root.querySelector('#live');
  const meter = root.querySelector('#meter');
  const hint = root.querySelector('#hint');
  const lost = root.querySelector('#lost');
  const nodeButtons = [];
  let continueWait = null;
  let restartArmed = false;
  let restartTimer = 0;
  let handlers = {};

  for (let index = 0; index < 9; index += 1) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'node';
    btn.dataset.index = String(index);
    btn.setAttribute('role', 'listitem');
    btn.tabIndex = index === 0 ? 0 : -1;
    btn.addEventListener('click', () => handlers.onSelect?.(btn.dataset.id));
    btn.addEventListener('focus', () => handlers.onFocus?.(btn.dataset.id));
    btn.addEventListener('keydown', (event) => {
      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
      event.preventDefault();
      const direction = event.key === 'ArrowLeft' || event.key === 'ArrowDown' ? 1 : -1;
      const next = (index + direction + 9) % 9;
      nodeButtons[index].tabIndex = -1;
      nodeButtons[next].tabIndex = 0;
      nodeButtons[next].focus();
    });
    members.append(btn);
    nodeButtons.push(btn);
  }

  function setRestartLabel(confirming) {
    restartBtn.querySelector('.lbl').textContent = confirming ? copy.replayConfirm : copy.replay;
    restartBtn.classList.toggle('is-armed', confirming);
  }

  root.querySelector('#start').addEventListener('click', () => handlers.onStart?.(true));
  root.querySelector('#silent').addEventListener('click', () => handlers.onStart?.(false));
  root.querySelector('#collective').addEventListener('click', () => handlers.onFinale?.());
  root.querySelector('#review').addEventListener('click', () => handlers.onReview?.());
  root.querySelector('#replay').addEventListener('click', () => handlers.onRestart?.());
  continueBtn.addEventListener('click', () => {
    continueWait?.('continue');
    continueWait = null;
  });
  audioBtn.addEventListener('click', () => handlers.onAudio?.());
  motionBtn.addEventListener('click', () => handlers.onMotion?.());
  restartBtn.addEventListener('click', () => {
    if (!restartArmed) {
      restartArmed = true;
      setRestartLabel(true);
      restartTimer = window.setTimeout(() => {
        restartArmed = false;
        setRestartLabel(false);
      }, 2800);
      return;
    }
    clearTimeout(restartTimer);
    restartArmed = false;
    setRestartLabel(false);
    handlers.onRestart?.();
  });
  root.querySelector('#lost-action').addEventListener('click', () => handlers.onContextLost?.());
  decode.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !continueBtn.hidden) {
      continueBtn.click();
    }
  });

  function labelFor(index, record, discovered, name) {
    if (discovered && name) return `عرض البصمة المكتشفة: ${name}`;
    return `اختيار البصمة المشفّرة ${index + 1} من 9`;
  }

  return {
    connect(next) {
      handlers = next;
    },
    setScene(scene) {
      document.body.dataset.scene = scene;
      meter.inert = scene !== 'realm';
      actions.inert = scene === 'focus';
      if (scene !== 'focus') {
        decode.hidden = true;
        continueBtn.hidden = true;
      }
      if (scene !== 'finale') finale.hidden = true;
    },
    setStatus(text) {
      statusEl.textContent = text;
    },
    setAudio(on) {
      audioBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
      audioBtn.querySelector('.ico').innerHTML = on ? ICONS.audio : ICONS.muted;
      audioBtn.setAttribute('aria-label', on ? 'كتم الصوت' : 'تشغيل الصوت');
    },
    setReduced(on) {
      document.documentElement.classList.toggle('is-reduced', on);
      document.documentElement.dataset.motion = on ? 'reduce' : 'full';
      motionBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
      motionBtn.querySelector('.ico').innerHTML = on ? ICONS.still : ICONS.motion;
      motionBtn.setAttribute('aria-label', on ? 'تشغيل الحركة الكاملة' : 'تقليل الحركة');
    },
    setQuality(tier) {
      document.body.dataset.quality = tier;
      document.body.classList.toggle('has-grain', tier !== 'low');
    },
    setRenderer(kind) {
      document.body.dataset.renderer = kind;
    },
    setCollective(show) {
      document.body.dataset.collective = show ? 'true' : 'false';
    },
    setMembers(records) {
      records.forEach((record, index) => {
        nodeButtons[index].dataset.id = record.id;
      });
    },
    setProgress(ids, names) {
      const known = new Set(ids);
      nodeButtons.forEach((btn, index) => {
        const id = btn.dataset.id;
        const on = known.has(id);
        btn.classList.toggle('is-on', on);
        btn.setAttribute('aria-label', labelFor(index, null, on, names.get(id)));
      });
      countEl.textContent = countLabel(known.size);
      countAr.textContent = progressLine(known.size);
    },
    pulseProgress() {
      countEl.classList.remove('is-pulse');
      void countEl.offsetWidth;
      countEl.classList.add('is-pulse');
    },
    placeSignature(text, point) {
      if (!text || !point) {
        sig.classList.remove('is-on');
        return;
      }
      const x = Math.min(window.innerWidth - 16, Math.max(16, point.x));
      const y = Math.min(window.innerHeight - 120, Math.max(72, point.y));
      sig.textContent = text;
      sig.style.transform = `translate(${x}px, ${y}px) translate(-50%, -130%)`;
      sig.classList.add('is-on');
    },
    beginDecode() {
      decode.hidden = false;
      decodeName.textContent = '';
      decodeName.classList.remove('is-in');
      decodeHex.textContent = '';
      decodeHex.classList.remove('is-dim');
      decodeSub.hidden = true;
      decodeError.hidden = true;
      continueBtn.hidden = true;
      decodeState.textContent = '';
      decode.setAttribute('aria-busy', 'true');
      sig.classList.remove('is-on');
    },
    setLabel(text) {
      decodeState.textContent = text;
    },
    scramble(text, ms, token) {
      const glyphs = '0123456789ABCDEF';
      return new Promise((resolve) => {
        const start = performance.now();
        const step = (now) => {
          if (token?.cancelled) {
            resolve('abort');
            return;
          }
          const t = Math.min(1, (now - start) / ms);
          const cut = Math.floor(t * text.length);
          let out = '';
          for (let i = 0; i < text.length; i += 1) {
            const char = text[i];
            if (char === ' ' || char === '\n') out += char;
            else if (i < cut) out += char;
            else out += glyphs[(Math.random() * 16) | 0];
          }
          decodeHex.textContent = out;
          if (t < 1) requestAnimationFrame(step);
          else resolve('ok');
        };
        requestAnimationFrame(step);
      });
    },
    revealName(name) {
      decodeHex.classList.add('is-dim');
      decodeSub.hidden = false;
      decodeError.hidden = true;
      decodeName.textContent = name;
      decodeName.classList.remove('is-in');
      void decodeName.offsetWidth;
      decodeName.classList.add('is-in');
      live.textContent = `تم كشف الهوية: ${name}`;
      return new Promise((resolve) => {
        let settled = false;
        const done = () => {
          if (settled) return;
          settled = true;
          resolve('ok');
        };
        decodeName.addEventListener('animationend', done, { once: true });
        window.setTimeout(done, 1400);
      });
    },
    showError(message) {
      decodeHex.classList.add('is-dim');
      decodeError.hidden = false;
      decodeError.textContent = message;
      live.textContent = message;
    },
    showContinue() {
      continueBtn.hidden = false;
      decode.setAttribute('aria-busy', 'false');
      continueBtn.focus();
    },
    waitForContinue(token) {
      return new Promise((resolve) => {
        continueWait = resolve;
        const watch = window.setInterval(() => {
          if (token?.cancelled) {
            window.clearInterval(watch);
            continueWait = null;
            resolve('abort');
          }
        }, 50);
        const previous = continueWait;
        continueWait = (value) => {
          window.clearInterval(watch);
          previous?.(value);
        };
      });
    },
    showFinale(entries) {
      names.innerHTML = '';
      entries.forEach((entry, index) => {
        const item = document.createElement('li');
        item.dataset.id = entry.id;
        item.lang = 'ar';
        item.textContent = entry.name;
        item.style.animationDelay = `${index * 0.08}s`;
        names.append(item);
      });
      finale.hidden = false;
      finale.classList.remove('is-in');
      void finale.offsetWidth;
      finale.classList.add('is-in');
      live.textContent = `${copy.finalAr} ${copy.thanks}`;
    },
    highlightName(id) {
      names.querySelectorAll('li').forEach((item) => {
        item.classList.toggle('is-lit', item.dataset.id === id);
      });
    },
    replayNames() {
      names.querySelectorAll('li').forEach((item) => {
        item.classList.remove('is-in');
        void item.offsetWidth;
        item.classList.add('is-in');
      });
    },
    showContextLost() {
      lost.hidden = false;
    },
    announce(text) {
      live.textContent = text;
    },
  };
}
