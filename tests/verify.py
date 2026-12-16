#!/usr/bin/env python3
import json
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[1]
REQUIRED = [
    "README.md", "LICENSE", "index.html", "commit-tools.js",
    "docs/CLASS-FA.md", "docs/CLASS-EN.md",
    "docs/HONEST-FA.md", "docs/HONEST-EN.md",
    "docs/LANGUAGE-PACK-STANDARD.md",
    "examples/commit-messages-fa.md", "examples/commit-messages-en.md",
    "examples/my-history.json",
    "locales/README.md", "locales/manifest.json",
    "locales/fa.json", "locales/en.json", "locales/template.json",
    "locales/packs.js", "locales/pack-tools.js",
    "tests/pack-tools.test.cjs", "tests/commit-tools.test.cjs", "tests/verify.py",
    "tools/build-locales.py",
]
KEY_PHRASES = {
    "README.md": ["کلاس Commit", "Commit Class", "No tracking", "هیچ ردیابی",
                  "هلو بپر تو گلو", "MIT", "Reality is the final judge"],
    "docs/CLASS-FA.md": ["تعمیرگاه دائمی", "برنامه زنده است"],
    "docs/CLASS-EN.md": ["permanent repair shop", "living program"],
    "docs/HONEST-FA.md": ["ما با صداقت", "جای Commit نیست"],
    "docs/HONEST-EN.md": ["We give with honesty", "do not belong in commits"],
    "locales/README.md": ["second-person", "نفر دوم", "هلو بپر تو گلو"],
    "docs/LANGUAGE-PACK-STANDARD.md": ["هلو بپر تو گلو", "safetyReviewed", "RTL/LTR"],
}
SECRET_PATTERNS = [
    r"ghp_[A-Za-z0-9]{20,}", r"github_pat_[A-Za-z0-9_]{20,}",
    r"sk-[A-Za-z0-9]{20,}", r"AKIA[0-9A-Z]{16}",
    r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----",
]
failures = []
for rel in REQUIRED:
    p = ROOT / rel
    if not p.is_file() or p.stat().st_size == 0:
        failures.append(f"missing or empty: {rel}")
for rel, phrases in KEY_PHRASES.items():
    text = (ROOT / rel).read_text(encoding="utf-8") if (ROOT / rel).exists() else ""
    for phrase in phrases:
        if phrase not in text:
            failures.append(f"missing phrase {phrase!r} in {rel}")
for path in ROOT.rglob("*"):
    if path.is_file() and path.suffix.lower() in {".md", ".html", ".py", ".txt", ".json", ".js", ".cjs"}:
        if path.name == "commit-tools.test.cjs":
            continue  # contains a synthetic secret pattern on purpose
        text = path.read_text(encoding="utf-8", errors="ignore")
        for pattern in SECRET_PATTERNS:
            if re.search(pattern, text):
                failures.append(f"possible secret in {path.relative_to(ROOT)}")

html = (ROOT / "index.html").read_text(encoding="utf-8")
for forbidden in ["localStorage", "sessionStorage", "document.cookie",
                  "google-analytics", "gtag("]:
    if forbidden in html:
        failures.append(f"tracking/storage forbidden in index.html: {forbidden}")
for marker in ['lang="fa"', 'dir="rtl"', 'id="game"', 'id="histories"',
               'id="buildBtn"', 'id="checkBtn"', 'id="quiz"', 'id="badges"',
               'id="langFa"', 'id="langEn"', "locales/packs.js",
               "locales/pack-tools.js", "commit-tools.js",
               "document.documentElement.dir", 'id="dlFa"', 'id="dlEn"',
               'id="dlTemplate"', 'id="packFile"', 'id="packExport"',
               "validatePack", "mergePack", "blankTemplate",
               "buildMessage", "checkMessage", 'id="exportProgress"']:
    if marker not in html:
        failures.append(f"missing HTML marker: {marker}")

def key_paths(obj, prefix=""):
    paths = set()
    if isinstance(obj, dict):
        for k, v in obj.items():
            paths |= key_paths(v, f"{prefix}.{k}" if prefix else k)
    elif isinstance(obj, list):
        paths.add(prefix + "[]")
        for item in obj:
            paths |= key_paths(item, prefix + "[]")
    else:
        paths.add(prefix)
    return paths

manifest = json.loads((ROOT / "locales/manifest.json").read_text(encoding="utf-8"))
packs = {}
for entry in manifest["packs"]:
    packs[entry["code"]] = json.loads((ROOT / "locales" / entry["file"]).read_text(encoding="utf-8"))
    meta = packs[entry["code"]]["meta"]
    if meta["code"] != entry["code"] or meta["dir"] != entry["dir"]:
        failures.append(f"manifest/meta mismatch for {entry['code']}")
if packs.get("fa", {}).get("meta", {}).get("dir") != "rtl":
    failures.append("fa pack must be rtl")
if packs.get("en", {}).get("meta", {}).get("dir") != "ltr":
    failures.append("en pack must be ltr")

codes = list(packs)
if len(codes) >= 2:
    base = key_paths(packs[codes[0]])
    for code in codes[1:]:
        other = key_paths(packs[code])
        if base != other:
            failures.append(f"key parity {codes[0]} vs {code}: "
                            f"only-{codes[0]}={sorted(base-other)} only-{code}={sorted(other-base)}")
    for section, count in [("scenarios", 8), ("histories", 2), ("quiz", 6), ("badges", 6)]:
        fa_ids = [e["id"] for e in packs["fa"][section]]
        en_ids = [e["id"] for e in packs["en"][section]]
        if fa_ids != en_ids:
            failures.append(f"{section} id mismatch: {fa_ids} vs {en_ids}")
        if len(en_ids) != count:
            failures.append(f"expected {count} {section}, got {len(en_ids)}")
    for code in codes:
        for key in ("secrets", "honesty", "reviewNote"):
            if not packs[code]["safety"].get(key):
                failures.append(f"{code} pack missing safety.{key}")
        for s in packs[code]["scenarios"]:
            if s["correct"] not in ("repair", "living", "depends"):
                failures.append(f"{code} scenario {s['id']} bad correct value")

policy = manifest.get("policy", {})
for key in ("demandDriven", "wholeAppSwitch", "safetyStrings", "fallback"):
    if key not in policy:
        failures.append(f"manifest policy missing {key}")
if "second-person" not in policy.get("safetyStrings", ""):
    failures.append("safety policy must require second-person review")

template = json.loads((ROOT / "locales/template.json").read_text(encoding="utf-8"))
if key_paths(template) != key_paths(packs["en"]):
    failures.append("template.json shape differs from en.json")
if template["meta"].get("safetyReviewed") is not False:
    failures.append("template must start safetyReviewed=false")
if any(v != "" for v in template["ui"].values()):
    failures.append("template ui values must be blank")

packs_js = (ROOT / "locales/packs.js").read_text(encoding="utf-8")
for code in codes:
    if f'"{code}"' not in packs_js:
        failures.append(f"packs.js missing pack {code} (rerun tools/build-locales.py)")

if failures:
    print("FAIL")
    for failure in failures:
        print("-", failure)
    sys.exit(1)
print(f"PASS: {len(REQUIRED)} required files, {len(codes)} language packs "
      f"({', '.join(codes)}) key parity, 8 game cards, 2 histories, 6 quiz, "
      f"6 badges, RTL/LTR, safety policy, secret scan clean")
