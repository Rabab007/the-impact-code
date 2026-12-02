import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { webcrypto } from 'node:crypto';
import { RECORDS, decryptRecord, presentCipher } from '../src/crypto.js';
import { copy } from '../src/content.js';
import { LAYOUTS, formationSlots, LINKS } from '../src/scene/layout.js';

const OFFICIAL = [
  'لمى الحارثي',
  'وسن النمري',
  'عبدالله الثقفي',
  'سلمى العبادي',
  'دينا العتيبي',
  'فجر الشهري',
  'شهد ال هادي',
  'ريماس الروقي',
  'شذى العتيبي',
];

function b64ToBytes(value) {
  return new Uint8Array(Buffer.from(value, 'base64'));
}

test('official names are preserved exactly', () => {
  const source = JSON.parse(readFileSync(resolve('data/members.source.json'), 'utf8'));
  assert.deepEqual(source.names, OFFICIAL);
});

test('vault contains nine unique AES-GCM records and no plaintext names', () => {
  const raw = readFileSync(resolve('src/data/vault.data.js'), 'utf8');
  assert.equal(RECORDS.length, 9);
  const ids = new Set();
  const ivs = new Set();
  const payloads = new Set();
  const signatures = new Set();
  for (const name of OFFICIAL) assert.equal(raw.includes(name), false, `plaintext leaked: ${name}`);
  for (const record of RECORDS) {
    ids.add(record.id);
    ivs.add(record.iv);
    payloads.add(record.ciphertext);
    const iv = b64ToBytes(record.iv);
    const cipher = b64ToBytes(record.ciphertext);
    assert.equal(iv.length, 12);
    assert.ok(cipher.length > 16);
    const view = presentCipher(record);
    signatures.add(view.signature);
    assert.match(view.signature, /^[0-9A-F]{4}( [0-9A-F]{4}){3}$/);
    assert.match(view.payload, /^[0-9A-F\n ]+$/);
    assert.equal(record.sha256.length, 64);
  }
  assert.equal(ids.size, 9);
  assert.equal(ivs.size, 9);
  assert.equal(payloads.size, 9);
  assert.equal(signatures.size, 9);
  const key = raw.match(/"key":\s*"([A-Za-z0-9+/=]+)"/);
  assert.ok(key);
  assert.equal(Buffer.from(key[1], 'base64').length, 32);
});

test('every record decrypts to the official Arabic name', async () => {
  assert.ok(webcrypto.subtle);
  const names = [];
  for (const record of RECORDS) {
    const result = await decryptRecord(record);
    assert.equal(result.verified, true, record.id);
    names.push(result.name);
  }
  assert.deepEqual(names, OFFICIAL);
});

test('official copy is unchanged', () => {
  assert.equal(copy.experience, 'THE IMPACT CODE');
  assert.equal(copy.title, 'صُنّاع الأثر | نوفمبر 2026');
  assert.equal(copy.opening, 'لكل إنجاز بصمة، ولكل أثر صانع.');
  assert.equal(copy.openingEn, 'Every impact has a signature.');
  assert.equal(copy.hashtag, '#BuildWithPAIC');
  assert.equal(copy.finalAr, 'تسع بصمات، أثر واحد.');
  assert.equal(copy.finalEn, 'Individual brilliance. Collective impact.');
  assert.equal(copy.thanks, 'شكرًا لصُنّاع الأثر');
  assert.equal(copy.start, 'ابدأ التجربة');
  assert.equal(copy.hint, 'اختر بصمة لاكتشاف صانع الأثر.');
  assert.equal(copy.continue, 'متابعة الاكتشاف');
  assert.equal(copy.replay, 'إعادة التجربة');
  assert.equal(copy.review, 'استعراض صُنّاع الأثر');
});

test('layouts and the collective formation contain nine equal places', () => {
  for (const positions of Object.values(LAYOUTS)) {
    assert.equal(positions.length, 9);
    for (const position of positions) assert.equal(position.length, 3);
  }
  for (const category of ['wide', 'square', 'tall']) {
    const slots = formationSlots(category);
    assert.equal(slots.length, 9);
    for (let layer = 0; layer < 3; layer += 1) {
      const distances = [0, 1, 2].map((offset) => {
        const slot = slots[layer * 3 + offset];
        return Math.hypot(slot[0], slot[2]);
      });
      assert.ok(Math.max(...distances) - Math.min(...distances) < 0.02);
      assert.ok(distances[0] > 0.7);
    }
  }
  const seen = new Set(LINKS.flat());
  assert.equal(seen.size, 9);
});
