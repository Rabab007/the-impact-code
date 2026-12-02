import { copy } from './content.js';
import { RECORD_IDS, RECORDS, decryptRecord, getRecord, presentCipher } from './crypto.js';
import { clearProgress, loadProgress, saveProgress } from './progress.js';
import { detectReduced, storeReduced } from './quality.js';
import { duration, playTimeline, wait } from './util.js';

export function createExperience({ realm, ui, audio }) {
  const names = new Map();
  const signatures = new Map(RECORDS.map((record) => [record.id, presentCipher(record).signature]));
  let discovered = new Set(loadProgress(RECORD_IDS));
  let token = { cancelled: false };
  let phase = 'boot';
  let busy = false;
  let reduced = detectReduced();

  ui.setReduced(reduced);
  ui.setMembers(RECORDS);
  ui.setAudio(false);
  ui.setScene('init');
  ui.setRenderer(realm.kind);
  realm.setDiscovered(discovered);

  function replaceToken() {
    token.cancelled = true;
    token = { cancelled: false };
    return token;
  }

  async function hydrate() {
    const valid = [];
    for (const id of discovered) {
      try {
        const result = await decryptRecord(getRecord(id));
        if (result.verified) {
          names.set(id, result.name);
          valid.push(id);
        }
      } catch (error) {
        console.error(error);
      }
    }
    discovered = new Set(valid);
    saveProgress(discovered);
    realm.setDiscovered(discovered);
    ui.setProgress([...discovered], names);
    ui.setCollective(discovered.size === 9);
  }

  async function boot() {
    if (!globalThis.crypto?.subtle) {
      ui.setStatus(copy.cryptoMissing);
      return;
    }
    ui.setStatus(copy.boot[0]);
    realm.boot();
    await Promise.all([
      hydrate(),
      document.fonts?.ready?.catch(() => {}),
    ]);
    ui.setStatus(copy.boot[1]);
    if ((await wait(reduced ? 160 : 520)) === 'abort') return;
    ui.setStatus(copy.boot[2]);
    if ((await wait(reduced ? 160 : 520)) === 'abort') return;
    ui.setStatus(copy.boot[3]);
    if ((await wait(reduced ? 140 : 380)) === 'abort') return;
    phase = 'ready';
    ui.setScene('ready');
  }

  async function toggleAudio() {
    if (audio.enabled) {
      audio.disable();
      ui.setAudio(false);
      return;
    }
    const ok = await audio.enable();
    ui.setAudio(ok);
    if (!ok) return;
    if (phase === 'finale') audio.bed('finale');
    else if (phase === 'realm' || phase === 'focus') audio.bed('realm');
    else audio.bed('intro');
  }

  function toggleMotion() {
    reduced = !reduced;
    storeReduced(reduced);
    ui.setReduced(reduced);
  }

  async function enter(withAudio) {
    if (phase !== 'ready' || busy) return;
    busy = true;
    const current = token;
    try {
      if (withAudio) {
        const ok = await audio.enable();
        ui.setAudio(ok);
        if (ok) audio.bed('intro');
      } else {
        audio.disable();
        ui.setAudio(false);
      }
      phase = 'entering';
      ui.setScene('entering');
      if (audio.enabled) audio.portal();
      realm.setDiscovered(discovered);
      const status = await realm.enter({ reduced, token: current });
      if (status === 'abort' || current.cancelled) return;
      phase = 'realm';
      ui.setScene('realm');
      if (audio.enabled) audio.bed('realm');
      ui.setCollective(discovered.size === 9);
    } finally {
      if (token === current) busy = false;
    }
  }

  async function finale(fromDiscovery = false) {
    if (discovered.size !== 9) return;
    if ([...RECORDS].some((record) => !names.get(record.id))) return;
    if (!fromDiscovery && (busy || phase === 'finale')) return;
    const current = token;
    if (!fromDiscovery) busy = true;
    phase = 'finale';
    ui.setScene('finale');
    ui.setCollective(false);
    if (audio.enabled) {
      audio.bed('finale');
      audio.finale();
    }
    try {
      await realm.finale({
        reduced,
        token: current,
        onWave: () => {
          if (current.cancelled) return;
          if (audio.enabled) audio.finaleHit();
          ui.showFinale(RECORDS.map((record) => ({ id: record.id, name: names.get(record.id) })));
        },
      });
    } finally {
      if (!fromDiscovery && token === current) busy = false;
    }
  }

  async function select(id) {
    if (!id) return;
    if (phase === 'finale') {
      ui.highlightName(id);
      realm.highlight(id);
      if (audio.enabled) audio.review();
      return;
    }
    if (busy || phase !== 'realm') return;
    const record = getRecord(id);
    if (!record) return;
    busy = true;
    const current = token;
    const revisit = discovered.has(id);
    const pending = decryptRecord(record).catch(() => ({ name: '', verified: false }));
    phase = 'focus';
    ui.setScene('focus');
    ui.beginDecode();
    if (audio.enabled) {
      audio.bed('focus');
      audio.select();
    }
    try {
      let status = await realm.moveTo(id, { reduced, revisit, token: current });
      if (status === 'abort' || current.cancelled) return;
      if (audio.enabled) audio.activate();
      status = await playTimeline(realm.energize(id, { reduced }), current);
      if (status === 'abort') return;
      if (audio.enabled) audio.transform();
      status = await playTimeline(realm.open(id, { reduced }), current);
      if (status === 'abort') return;
      ui.setLabel(copy.states.detected);
      if (audio.enabled) audio.scan();
      status = await ui.scramble(presentCipher(record).payload, duration(1.05, reduced, revisit ? 0.65 : 1) * 1000, current);
      if (status === 'abort') return;
      ui.setLabel(copy.states.progress);
      const result = await pending;
      if (current.cancelled) return;
      status = await wait(duration(0.4, reduced) * 1000, current);
      if (status === 'abort') return;
      if (!result.verified) {
        ui.setLabel(copy.states.mismatch);
        ui.showError(copy.error);
        ui.showContinue();
        status = await ui.waitForContinue(current);
        if (status !== 'abort') {
          await playTimeline(realm.close(id, { reduced }), current);
          await realm.returnCamera({ reduced, token: current });
        }
        phase = 'realm';
        ui.setScene('realm');
        if (audio.enabled) audio.bed('realm');
        return;
      }
      ui.setLabel(copy.states.verified);
      if (audio.enabled) audio.verified();
      status = await wait(duration(0.34, reduced) * 1000, current);
      if (status === 'abort') return;
      ui.setLabel(copy.states.decoded);
      if (audio.enabled) audio.reveal();
      realm.pulse(id);
      await ui.revealName(result.name);
      if (current.cancelled) return;
      if (!revisit) {
        discovered.add(id);
        names.set(id, result.name);
        saveProgress(discovered);
        realm.markDiscovered(id);
        ui.setProgress([...discovered], names);
        ui.pulseProgress();
        if (audio.enabled) audio.progress();
      }
      ui.showContinue();
      status = await ui.waitForContinue(current);
      if (status === 'abort') return;
      if (audio.enabled) audio.reassemble();
      await playTimeline(realm.close(id, { reduced }), current);
      if (current.cancelled) return;
      await realm.returnCamera({ reduced, token: current });
      if (current.cancelled) return;
      phase = 'realm';
      ui.setScene('realm');
      if (audio.enabled) audio.bed('realm');
      if (!revisit && discovered.size === 9) {
        await finale(true);
      } else {
        ui.setCollective(discovered.size === 9);
      }
    } catch (error) {
      console.error(error);
      if (!current.cancelled) {
        ui.setLabel(copy.states.mismatch);
        ui.showError(copy.error);
        ui.showContinue();
        const status = await ui.waitForContinue(current);
        if (status !== 'abort' && !current.cancelled) {
          await playTimeline(realm.close(id, { reduced }), current);
          await realm.returnCamera({ reduced, token: current });
          phase = 'realm';
          ui.setScene('realm');
          if (audio.enabled) audio.bed('realm');
        }
      }
    } finally {
      if (token === current) busy = false;
    }
  }

  async function restart() {
    const current = replaceToken();
    busy = true;
    discovered = new Set();
    names.clear();
    clearProgress();
    ui.setProgress([], names);
    ui.setCollective(false);
    ui.placeSignature('', null);
    ui.setScene('entering');
    if (audio.enabled) audio.bed('intro');
    await realm.reset(current);
    phase = 'ready';
    ui.setScene('ready');
    busy = false;
  }

  realm.connect({
    onSelect: (id) => { select(id); },
    onHover: (id) => {
      if (phase === 'realm' && id && audio.enabled) audio.hover();
    },
    onContextLost: () => ui.showContextLost(),
  });

  ui.connect({
    onStart: (withAudio) => { enter(withAudio); },
    onSelect: (id) => { select(id); },
    onFocus: (id) => realm.setActiveId(id),
    onAudio: () => { toggleAudio(); },
    onMotion: () => toggleMotion(),
    onRestart: () => { restart(); },
    onFinale: () => { finale(false); },
    onReview: () => {
      ui.replayNames();
      if (audio.enabled) audio.review();
    },
    onContextLost: () => {
      const url = new URL(location.href);
      url.searchParams.set('render', 'dom');
      location.assign(url.toString());
    },
  });

  return {
    boot,
    frame(dt) {
      realm.update(dt);
      audio.tick(dt);
      if (phase === 'realm') {
        const id = realm.getHoverId();
        const point = id ? realm.getAnchor() : null;
        ui.placeSignature(id && point ? signatures.get(id) : '', point);
      } else {
        ui.placeSignature('', null);
      }
    },
  };
}
