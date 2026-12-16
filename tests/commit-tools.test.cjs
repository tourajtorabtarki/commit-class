'use strict';
const assert = require('assert');
const { buildMessage, checkMessage } = require('../commit-tools.js');

const built = buildMessage({ type: 'feat', scope: 'Language Pack!', summary: 'Add self-service download.',
  why: 'users build their own language', test: 'pack tests PASS' });
assert.ok(built.startsWith('feat(languagepack): add self-service download'), built);
assert.ok(built.includes('Users build their own language.'));
assert.ok(built.includes('Test: pack tests PASS.'));
assert.ok(checkMessage(built).score >= 80, 'built message should score well');

assert.strictEqual(checkMessage('').score, 0);
assert.ok(checkMessage('update').issues.includes('vague'));
assert.ok(checkMessage('fix stuff').score < 60);
const long = checkMessage('feat: ' + 'x'.repeat(90) + '\n\nWhy.\n\nTest: PASS.');
assert.ok(long.issues.includes('long'));
assert.ok(checkMessage('feat: add a clear new thing').issues.includes('noWhy'));
assert.ok(checkMessage('feat: add a clear new thing\n\nBecause users asked.').issues.includes('noTest'));
assert.ok(checkMessage('FIX THE WHOLE PROGRAM NOW PLEASE\n\nWhy.\n\nTest: PASS.').issues.includes('caps'));
const secret = checkMessage('chore: add key ghp_' + 'A'.repeat(30) + '\n\nWhy.\n\nTest: PASS.');
assert.ok(secret.issues.includes('secret') && secret.score <= 10);
const good = checkMessage('docs: record hidden-space lesson\n\nThe next beginner should not repeat it.\n\nTest: FA/EN review PASS.');
assert.deepStrictEqual(good.issues, ['good']);
assert.strictEqual(good.score, 100);
console.log('PASS commit-tools: builder, vague/long/noWhy/noTest/caps/secret/good');
