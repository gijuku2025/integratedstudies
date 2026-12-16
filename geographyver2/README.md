# Junior High Geography

## Files
- `index.html` – the page. `css/style.css` – appearance.
- `js/` – the code: `storage.js` (all saving), `speech.js` (audio), `reading.js`, `review.js`, `study.js` (word cards), `app.js` (screens), `util.js`.
- `data/chapters.json` – the chapter list. `data/ch01.json`, `ch02.json`... – one file per chapter.
- `audio/` – recordings made by `make_geography_audio.py`.
- `check_chapters.py` – checks the chapters before you upload. `tests/test_app.py` – tests the app.

## Publish
Upload everything except `tests`, `*.py` and `README.md` to a GitHub repository, then Settings > Pages > Deploy from a branch > main / root.

## Add a chapter
1. Copy `data/ch01.json` to `data/ch02.json` and edit it. Give every chapter, part, review group and question an `"id"` starting with the chapter id (`ch02`, `ch02-p1`, `ch02-g1`, `ch02-g1-q1`). **Never change an id after students have used it**: their scores are saved under it.
2. In `questions`, list the correct answer first (the app shuffles them).
3. Add the chapter to `data/chapters.json`, listing its review group ids.
4. Record audio, then check: `python3 make_geography_audio.py` and `python3 check_chapters.py`.

## Try it on your Mac
Run `python3 -m http.server` in this folder and open http://localhost:8000.

## Run the tests
Once: `pip install playwright` then `playwright install chromium`. Then: `python3 tests/test_app.py`. All tests should say PASS.

## Record audio (Kokoro)
1. `source ~/kokoro-env/bin/activate`, then `cd` into this folder.
2. Sample: `python3 make_geography_audio.py --test` (files go in `audio/test`).
3. Everything: `python3 make_geography_audio.py`.
4. Upload the `audio` folder.
