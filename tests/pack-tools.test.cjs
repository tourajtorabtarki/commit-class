'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { validatePack, mergePack, blankTemplate, escapeHtml } = require('../locales/pack-tools.js');
const en = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'locales', 'en.json'), 'utf8'));
const fa = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'locales', 'fa.json'), 'utf8'));

assert.strictEqual(fa.meta.dir, 'rtl');
assert.strictEqual(en.meta.dir, 'ltr');
assert.deepStrictEqual(Object.keys(fa.ui).sort(), Object.keys(en.ui).sort());
assert.strictEqual(fa.scenarios.length, 8);
assert.strictEqual(fa.quiz.length, 6);
assert.strictEqual(fa.badges.length, 6);

// Partial custom pack: missing keys fall back to English, safety held.
const custom = { meta: { code: 'tr', name: 'Türkçe', dir: 'ltr', safetyReviewed: false },
  ui: { title: 'Commit Sınıfı' }, safety: { secrets: 'çeviri' } };
const v = validatePack(custom, en);
assert.ok(v.ok, v.errors.join('; '));
assert.ok(v.missing.length > 0);
const merged = mergePack(custom, en);
assert.strictEqual(merged.ui.title, 'Commit Sınıfı');
assert.strictEqual(merged.ui.subtitle, en.ui.subtitle);
assert.strictEqual(merged.safety.secrets, en.safety.secrets);
assert.strictEqual(merged.scenarios[0].correct, en.scenarios[0].correct);

// Reviewed safety strings are accepted.
const reviewed = JSON.parse(JSON.stringify(custom));
reviewed.meta.safetyReviewed = true;
assert.strictEqual(mergePack(reviewed, en).safety.secrets, 'çeviri');

// Bad packs are rejected.
assert.ok(!validatePack({ meta: { code: '!!', name: '', dir: 'up' } }, en).ok);
assert.ok(!validatePack('nope', en).ok);
assert.ok(!validatePack({ meta: { code: 'tr', name: 'T', dir: 'ltr' }, ui: { title: 5 } }, en).ok);

// Template: blank strings, structural fields kept, safety unreviewed.
const tpl = blankTemplate(en);
assert.strictEqual(tpl.meta.safetyReviewed, false);
assert.ok(Object.values(tpl.ui).every(x => x === ''));
assert.strictEqual(tpl.scenarios[0].id, en.scenarios[0].id);
assert.strictEqual(tpl.quiz[0].correct, en.quiz[0].correct);

assert.strictEqual(escapeHtml('<script>x</script>'), '&lt;script&gt;x&lt;/script&gt;');
console.log('PASS pack-tools: parity, fallback, safety hold, rejection, template, escape');
