// Commit Class — language-pack tools. Custom pack = untrusted: validate,
// escape, English fallback, safety only after second-person review.
(function (global) {
  'use strict';
  var CODE_RE = /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/;
  var KEEP = { id: 1, icon: 1, correct: 1 };
  function isObj(x) { return x !== null && typeof x === 'object' && !Array.isArray(x); }
  function isStr(x) { return typeof x === 'string'; }
  function escapeHtml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/&lt;(\/?)(code|b)&gt;/g, '<$1$2>');
  }
  function validatePack(input, reference) {
    var errors = [], missing = [];
    if (!isObj(input)) return { ok: false, errors: ['pack is not a JSON object'], missing: [], pack: null };
    var meta = input.meta;
    if (!isObj(meta)) errors.push('meta is missing');
    else {
      if (!isStr(meta.code) || !CODE_RE.test(meta.code)) errors.push('meta.code must look like "tr" or "pt-BR"');
      if (!isStr(meta.name) || !meta.name.trim()) errors.push('meta.name is missing');
      if (meta.dir !== 'rtl' && meta.dir !== 'ltr') errors.push('meta.dir must be "rtl" or "ltr"');
    }
    ['ui', 'safety'].forEach(function (section) {
      if (input[section] !== undefined && !isObj(input[section])) errors.push(section + ' must be an object');
      var obj = isObj(input[section]) ? input[section] : {};
      Object.keys(reference[section]).forEach(function (k) {
        if (obj[k] === undefined || obj[k] === '') missing.push(section + '.' + k);
        else if (!isStr(obj[k])) errors.push(section + '.' + k + ' must be a string');
      });
    });
    ['scenarios', 'histories', 'quiz', 'badges'].forEach(function (section) {
      if (input[section] === undefined) { missing.push(section); return; }
      if (!Array.isArray(input[section])) { errors.push(section + ' must be a list'); return; }
      if (input[section].length < reference[section].length) missing.push(section + ' (short)');
      input[section].forEach(function (item, i) {
        if (!isObj(item)) { errors.push(section + '[' + i + '] must be an object'); return; }
        Object.keys(reference[section][0] || {}).forEach(function (k) {
          var ref = reference[section][0][k];
          if (item[k] !== undefined && typeof item[k] !== typeof ref && !Array.isArray(ref))
            errors.push(section + '[' + i + '].' + k + ' has wrong type');
          if (Array.isArray(ref) && item[k] !== undefined && !Array.isArray(item[k]))
            errors.push(section + '[' + i + '].' + k + ' must be a list');
        });
      });
    });
    return { ok: errors.length === 0, errors: errors, missing: missing, pack: errors.length === 0 ? input : null };
  }
  function mergeValue(custom, fallback, key, section) {
    if (KEEP[key] && section !== 'ui') return fallback;
    if (Array.isArray(fallback)) {
      if (!Array.isArray(custom) || !custom.length) return JSON.parse(JSON.stringify(fallback));
      return fallback.map(function (ref, i) { return mergeValue(custom[i], ref, null, section); });
    }
    if (isObj(fallback)) {
      var out = {};
      Object.keys(fallback).forEach(function (k) {
        out[k] = mergeValue(isObj(custom) ? custom[k] : undefined, fallback[k], k, section || k);
      });
      return out;
    }
    if (typeof fallback === 'number') return fallback;
    return isStr(custom) && custom ? custom : fallback;
  }
  function mergePack(custom, fallback) {
    var merged = mergeValue(custom, fallback, null);
    var reviewed = isObj(custom.meta) && custom.meta.safetyReviewed === true;
    merged.meta = { code: custom.meta.code, name: custom.meta.name, dir: custom.meta.dir,
      reviewed: custom.meta.reviewed === true, safetyReviewed: reviewed, custom: true };
    if (!reviewed) merged.safety = JSON.parse(JSON.stringify(fallback.safety));
    return merged;
  }
  function blankValue(v, key, section) {
    if (KEEP[key] && section !== 'ui') return v;
    if (Array.isArray(v)) return v.map(function (x) { return blankValue(x, null, section); });
    if (isObj(v)) { var o = {}; Object.keys(v).forEach(function (k) { o[k] = blankValue(v[k], k, section || k); }); return o; }
    if (typeof v === 'number') return v;
    return '';
  }
  function blankTemplate(reference) {
    var t = blankValue(reference, null);
    t.meta = { code: 'xx', name: 'Your language', dir: 'ltr', reviewed: false, safetyReviewed: false };
    return t;
  }
  var api = { validatePack: validatePack, mergePack: mergePack, blankTemplate: blankTemplate, escapeHtml: escapeHtml };
  global.TINA_PACK_TOOLS = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
