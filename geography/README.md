# Junior High Geography

**Publish:** upload `index.html` and the `data` folder to a GitHub repository, then Settings > Pages > Deploy from a branch > main / root. Open the github.io address it gives you.

**Add a chapter:** copy `data/ch01.json` to `data/ch02.json`, edit it, and add a line to `data/chapters.json`. In `questions`, list the correct answer first (the app shuffles them).

**Test on your Mac:** run `python3 -m http.server` in this folder and open http://localhost:8000.

## Record audio with Kokoro
1. In Terminal: `source ~/kokoro-env/bin/activate`, then `cd` into this folder.
2. Test: `python3 make_geography_audio.py --test`
3. Record everything: `python3 make_geography_audio.py`
4. Upload the `audio` folder next to `index.html`.

**Before uploading:** run `python3 check_chapters.py`.
