#!/usr/bin/env python3
"""Record every line and word with Kokoro. Run in the folder that holds index.html
(chapter text is read from data/ch01.json, data/ch02.json, ...):
   python3 make_geography_audio.py --test      (3 sample lines in audio/test)
   python3 make_geography_audio.py             (everything, Isabella's voice)
   python3 make_geography_audio.py af_bella    (a different voice)
Files already recorded with the same settings are skipped;
delete an MP3 and run again to redo just that one.
"""
import glob, json, os, re, sys
try:
    import numpy as np, soundfile as sf
    from kokoro import KPipeline
except ImportError:
    sys.exit("Kokoro is not available. First run:  source ~/kokoro-env/bin/activate")

SPEED = 0.9   # lower is slower, 1.0 is normal
RATE = 24000

args = [a for a in sys.argv[1:] if a != "--test"]
if len(args) > 1: sys.exit(__doc__)
VOICE, TEST = (args[0] if args else "bf_isabella"), "--test" in sys.argv
pipeline = KPipeline(lang_code=VOICE[0], repo_id="hexgrad/Kokoro-82M")   # b = British, a = American

def speak(text):
    """Return the audio and each word's start time (None if they cannot be matched)."""
    chunks, starts, offset, new_word = [], [], 0.0, True
    for result in pipeline(text, voice=VOICE, speed=SPEED):
        audio = np.asarray(result.audio)
        for token in result.tokens or []:
            if new_word: starts.append(None)
            start = getattr(token, "start_ts", None)
            if starts[-1] is None and start is not None: starts[-1] = round(offset + start, 2)
            new_word = bool(token.whitespace)
        chunks.append(audio)
        offset += len(audio) / RATE
        new_word = True
    ok = len(starts) == len(text.split(" ")) and None not in starts
    return np.concatenate(chunks), starts if ok else None

def cut_point(audio, at):
    """Cut in the silence before the word, using the timing only as a guide."""
    size = RATE // 100                                    # 10 ms frames
    frames = len(audio) // size
    loud = np.sqrt((np.asarray(audio[:frames * size], dtype=float).reshape(frames, size) ** 2).mean(1))
    quiet = loud < max(0.01, 0.04 * loud.max())
    guide, runs, i = at // size, [], 0
    while i < frames:
        if quiet[i]:
            j = i
            while j < frames and quiet[j]: j += 1
            if j - i >= 5 and i <= guide + 10 and j >= guide - 40: runs.append((i, j))
            i = j
        else: i += 1
    if not runs: return max(0, (guide - 8) * size)         # no gap found: start a little early
    start, end = runs[-1]
    return max(start, end - 4) * size                       # leave 40 ms of silence before the word


def speak_word(word):
    """Say the word at the end of a phrase so its ending sounds natural, then cut it out."""
    audio, times = speak(f"The word is, {word}.")
    if times:
        audio = audio[cut_point(audio, int(times[-len(word.split())] * RATE)):].copy()
    else:
        audio = speak(word + ".")[0]
    fade = min(len(audio), RATE // 200)
    audio[:fade] *= np.linspace(0, 1, fade)
    return np.concatenate([audio, np.zeros(RATE // 4)]), None

def key(token):  # same rule as the app
    return re.sub(r"^[^a-z0-9]+|[^a-z0-9%]+$", "", token.lower())

def save_json(path, value, prefix="", suffix=""):
    with open(path, "w", encoding="utf-8") as f:
        f.write(prefix + json.dumps(value, ensure_ascii=False) + suffix)

os.makedirs("audio", exist_ok=True)
try: cache = json.load(open("audio/cache.json", encoding="utf-8"))
except FileNotFoundError: cache = {}

def record(path, text, word=False):
    """Make one MP3 (unless it is already up to date) and return each word's start time."""
    settings = [text, VOICE, "kokoro", SPEED] + (["phrase", "cut2"] if word else [])
    if os.path.exists(path) and cache.get(path, {}).get("settings") == settings:
        return cache[path]["times"]
    audio, times = speak_word(text) if word else speak(text)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    sf.write(path, audio, RATE, format="MP3")
    cache[path] = {"settings": settings, "times": times}
    save_json("audio/cache.json", cache)
    print(path, text, "" if times or word else "(word timing will be estimated)")
    return times

sources = sorted((int(re.search(r"ch(\d+)\.json$", f).group(1)), f) for f in glob.glob("data/ch*.json") if re.search(r"ch\d+\.json$", f))
if not sources: sys.exit("No chapter files found in the data folder.")
if TEST:  # separate folder, so the real recordings and audio list are never touched
    with open(sources[0][1], encoding="utf-8") as f: first = [l for p in json.load(f)["parts"] for l in p["lines"]][:3]
    os.makedirs("audio/test", exist_ok=True)
    for i, line in enumerate(first, 1):
        sf.write(f"audio/test/{i}.mp3", speak(line[0] if isinstance(line, list) else line)[0], RATE, format="MP3")
    sys.exit("Test recordings are in audio/test (voice: " + VOICE + ").")
lines, words = {}, {}
for chapter, source in sources:
    with open(source, encoding="utf-8") as f: data = json.load(f)
    parts = data["parts"]
    for p, part in enumerate(parts, 1):
        for n, line in enumerate(part["lines"], 1):
            text = line[0] if isinstance(line, list) else line
            path = f"audio/ch{chapter:02}/{chapter}-{p}-{n}.mp3"
            lines[text] = [path, record(path, text)]
            for k in filter(None, map(key, text.split(" "))):
                if k not in words:
                    words[k] = "audio/words/" + k.replace("%", "pct").replace(",", "") + ".mp3"
                    record(words[k], k, word=True)
    for phrase in data.get("phrases", {}):
        if phrase not in words:
            words[phrase] = "audio/words/" + phrase.replace(" ", "-") + ".mp3"
            record(words[phrase], phrase, word=True)
save_json("audio/manifest.js", {"lines": lines, "words": words}, "window.AUDIO=", ";")
print(f"Done: {len(lines)} lines, {len(words)} words. Upload the whole 'audio' folder.")
