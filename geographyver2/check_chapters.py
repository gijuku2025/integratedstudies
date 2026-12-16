#!/usr/bin/env python3
"""Check every chapter before uploading. Run in the app folder:  python3 check_chapters.py"""
import json, os, re

errors, warnings = [], []
def key(token): return re.sub(r"^[^a-z0-9]+|[^a-z0-9%]+$", "", token.lower())
def load(path):
    try:
        with open(path, encoding="utf-8") as f: return json.load(f)
    except (OSError, ValueError) as e: errors.append(f"{path}: {e}")

audio = None
if os.path.exists("audio/manifest.js"):
    with open("audio/manifest.js", encoding="utf-8") as f:
        audio = json.loads(f.read().strip().removeprefix("window.AUDIO=").removesuffix(";"))
else: warnings.append("No audio/manifest.js: the app will use text-to-speech.")

def check_audio(kind, text, where):
    if audio is None: return
    entry = audio[kind].get(text)
    path = entry[0] if kind == "lines" and entry else entry
    if not path or not os.path.exists(path): warnings.append(f"{where}: no recording for “{text}”")

chapters = load("data/chapters.json") or []
for number, chapter in enumerate(chapters, 1):
    path = chapter.get("file", "")
    if path != f"data/ch{number:02}.json": errors.append(f"chapters.json: entry {number} should use data/ch{number:02}.json")
    data = load(path)
    if data is None: continue
    if data.get("id") != chapter.get("id"): errors.append(f"{path}: id “{data.get('id')}” does not match chapters.json “{chapter.get('id')}”")
    if chapter.get("groups") != [g.get("id") for g in data.get("review", [])]:
        errors.append(f"{path}: chapters.json \"groups\" must list the review group ids in order")
    ids = [data.get("id")] + [x.get("id") for x in data.get("parts", []) + data.get("review", [])] + [q.get("id") for g in data.get("review", []) for q in g.get("questions", [])]
    if None in ids or "" in ids: errors.append(f"{path}: every chapter, part, review group and question needs an \"id\"")
    if len(set(ids)) != len(ids): errors.append(f"{path}: ids must be unique")
    if any(i and not str(i).startswith(data.get("id", "?")) for i in ids): errors.append(f"{path}: every id should start with the chapter id")
    try:
        words, seen = data["words"], set()
        for p, part in enumerate(data["parts"], 1):
            where = f"{path} part {p}"
            if not part["title"] or not part["lines"]: errors.append(f"{where}: needs a title and lines")
            for line in part["lines"]:
                text = line[0] if isinstance(line, list) else line
                check_audio("lines", text, where)
                for k in filter(None, map(key, text.split(" "))):
                    if k in seen: continue
                    seen.add(k)
                    if not words.get(k): errors.append(f"{where}: no meaning for “{k}” in \"words\"")
                    check_audio("words", k, where)
        flat = " " + " ".join(key(t) for part in data["parts"] for l in part["lines"] for t in (l[0] if isinstance(l, list) else l).split(" ")) + " "
        for phrase, meaning in data.get("phrases", {}).items():
            if not meaning: errors.append(f"{path}: phrase “{phrase}” has no meaning")
            if f" {phrase} " not in flat: errors.append(f"{path}: phrase “{phrase}” is not in the text (use lower case)")
            check_audio("words", phrase, path)
        for g, group in enumerate(data["review"], 1):
            where = f"{path} review group {g}"
            if not 1 <= group["from"] <= group["to"] <= len(data["parts"]):
                errors.append(f"{where}: \"from\"/\"to\" do not match the parts"); continue
            for q in group["questions"]:
                if not q.get("q") or not q.get("ja") or len(set(q["options"])) != 3 or len(q["options"]) != 3:
                    errors.append(f"{where}: “{q.get('q')}” needs q, ja and 3 different options")
            pairs = group["matching"]
            if len(pairs) < 2 or any(len(p) != 2 for p in pairs): errors.append(f"{where}: matching needs pairs of [Japanese, English]")
            section = {key(t) for part in data["parts"][group["from"] - 1:group["to"]] for l in part["lines"]
                       for t in (l[0] if isinstance(l, list) else l).split(" ")}
            for gap in group.get("gaps", []):
                if gap.lower() not in section: errors.append(f"{where}: gap word “{gap}” is not in the text")
    except (KeyError, TypeError) as e:
        errors.append(f"{path}: missing or wrongly shaped item {e}")

for m in errors: print("ERROR  ", m)
for m in warnings: print("warning", m)
print(f"{len(chapters)} chapter(s): {len(errors)} errors, {len(warnings)} warnings")
raise SystemExit(1 if errors else 0)
