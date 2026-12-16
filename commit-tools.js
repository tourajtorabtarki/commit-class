// Commit Class — pure message builder/checker. Browser + Node tests.
(function (global) {
  'use strict';
  var TYPES = ['feat', 'fix', 'docs', 'test', 'refactor', 'chore'];
  var VAGUE = ['update', 'fix', 'fix stuff', 'changes', 'stuff', 'oops', 'final', 'final2',
               'please work', 'درستش کردم', 'به‌روزرسانی', 'تغییرات'];
  var SECRET_RE = /(ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY-----|password\s*[:=]\s*\S+)/i;
  function clean(s) { return String(s == null ? '' : s).trim().replace(/\s+/g, ' '); }
  function buildMessage(input) {
    input = input || {};
    var type = TYPES.indexOf(input.type) >= 0 ? input.type : 'feat';
    var scope = clean(input.scope).toLowerCase().replace(/[^a-z0-9-]/g, '');
    var summary = clean(input.summary).replace(/\.+$/, '');
    if (summary) summary = summary.charAt(0).toLowerCase() + summary.slice(1);
    var subject = type + (scope ? '(' + scope + ')' : '') + ': ' + summary;
    var lines = [subject];
    var why = clean(input.why), test = clean(input.test);
    if (why) lines.push('', why.charAt(0).toUpperCase() + why.slice(1).replace(/\.+$/, '') + '.');
    if (test) lines.push('', 'Test: ' + test.replace(/\.+$/, '') + '.');
    return lines.join('\n');
  }
  function checkMessage(message) {
    var text = String(message == null ? '' : message).trim();
    var issues = [], score = 100;
    if (!text) return { score: 0, issues: ['empty'], subject: '' };
    var parts = text.split(/\n\s*\n/);
    var subject = parts[0].split('\n')[0].trim();
    var body = parts.slice(1).join('\n').trim();
    var bare = subject.replace(/^(feat|fix|docs|test|refactor|chore)(\([^)]*\))?:\s*/i, '').trim().toLowerCase();
    if (VAGUE.indexOf(bare) >= 0 || bare.length < 12) { issues.push('vague'); score -= 35; }
    if (subject.length > 72) { issues.push('long'); score -= 15; }
    if (!body) { issues.push('noWhy'); score -= 20; }
    if (!/(test|verify|pass|checked|تست|بررسی|آزمایش)/i.test(text)) { issues.push('noTest'); score -= 15; }
    var letters = subject.replace(/[^A-Za-z]/g, '');
    if (letters.length > 8 && letters === letters.toUpperCase()) { issues.push('caps'); score -= 10; }
    if (SECRET_RE.test(text)) { issues.push('secret'); score = Math.min(score, 10); }
    if (!issues.length) issues.push('good');
    return { score: Math.max(0, score), issues: issues, subject: subject };
  }
  var api = { buildMessage: buildMessage, checkMessage: checkMessage, TYPES: TYPES };
  global.COMMIT_TOOLS = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
