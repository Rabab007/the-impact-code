import '@fontsource/ibm-plex-sans-arabic/400.css';
import '@fontsource/ibm-plex-sans-arabic/500.css';
import '@fontsource/ibm-plex-sans-arabic/600.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import './styles.css';
import { createAudio } from './audio.js';
import { copy } from './content.js';
import { createExperience } from './experience.js';
import { createFallback } from './fallback.js';
import { hasWebGL, detectQuality } from './quality.js';
import { createWebGLRealm } from './scene/realm.js';
import { createUI } from './ui.js';

function fatal(message) {
  const panel = document.createElement('div');
  panel.className = 'fatal';
  panel.lang = 'ar';
  panel.dir = 'rtl';
  const title = document.createElement('p');
  title.textContent = copy.fatal;
  const detail = document.createElement('p');
  detail.lang = 'en';
  detail.dir = 'ltr';
  detail.textContent = message || '';
  panel.append(title, detail);
  document.body.append(panel);
}

async function mount() {
  const root = document.querySelector('#app');
  const canvas = document.querySelector('#scene');
  const ui = createUI(root);
  ui.setQuality(detectQuality());
  const audio = createAudio();
  const params = new URLSearchParams(location.search);
  let realm;
  if (params.get('render') === 'dom' || !hasWebGL()) {
    realm = createFallback();
  } else {
    try {
      realm = createWebGLRealm(canvas);
    } catch (error) {
      console.error(error);
      realm = createFallback();
    }
  }
  const experience = createExperience({ realm, ui, audio });
  const onResize = () => realm.resize();
  window.addEventListener('resize', onResize);
  window.visualViewport?.addEventListener('resize', onResize);
  document.addEventListener('visibilitychange', () => {
    audio.setHidden(document.hidden);
  });
  let last = performance.now();
  const loop = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    experience.frame(dt);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  await experience.boot();
}

mount().catch((error) => {
  console.error(error);
  fatal(error?.message);
});
