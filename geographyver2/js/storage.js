/* All saving goes through Store. To move to an online database, replace `backend`
   (and keep the Store functions as they are). */
const backend = {
  load: async (key, fallback) => { try { return JSON.parse(localStorage[key]) ?? fallback } catch { return fallback } },
  save: (key, value) => { try { localStorage[key] = JSON.stringify(value) } catch {} }
};

/* A short, stable id for a sentence: the same text always gives the same id. */
const sid = text => { let x = 5381; for (const c of text) x = (x * 33 ^ c.charCodeAt(0)) >>> 0; return "s" + x.toString(36) };

const Store = (() => {
  let settings = { rate: .85, voice: "" }, words = {}, progress = {}, answers = {};
  const today = days => { const d = new Date; d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + days); return d.getTime() };

  /* Older versions saved progress by position ("0:1:quiz"). Convert to permanent ids. */
  function migrate(chapters) {
    let changed = false;
    for (const key of Object.keys(progress)) {
      const old = key.match(/^(\d+):(\d+):(\w+)$/);
      if (old) {
        const group = chapters[+old[1]]?.groups?.[+old[2]];
        if (group) {
          let entry = progress[key];
          if (entry.done) entry = { ...entry, done: entry.done.map(sid) };
          progress[`${group}:${old[3]}`] ??= entry;
        }
      } else if (!/^\d+:n$/.test(key)) continue;
      delete progress[key]; changed = true;
    }
    if (changed) backend.save("geoProg", progress);
  }

  return {
    async init(chapters) {
      settings = await backend.load("geoSet", settings);
      words = await backend.load("geoWords", {});
      progress = await backend.load("geoProg", {});
      answers = await backend.load("geoAns", {});
      migrate(chapters);
    },
    /* settings */
    get rate() { return settings.rate },
    get voice() { return settings.voice },
    set(name, value) { settings[name] = value; backend.save("geoSet", settings) },
    /* study list */
    word: k => words[k],
    wordKeys: () => Object.keys(words).filter(k => words[k].ja),
    isDue: k => words[k].due <= Date.now(),
    dueCount: () => Object.keys(words).filter(k => words[k].ja && words[k].due <= Date.now()).length,
    addWord(k, ja) { words[k] ??= { ja, box: 0, due: 0 }; backend.save("geoWords", words) },
    removeWord(k) { delete words[k]; backend.save("geoWords", words) },
    review(k, box, due) { Object.assign(words[k], { box, due }); backend.save("geoWords", words) },
    nextDue: box => today([0, 1, 3, 7, 14][box]),
    /* scores, keyed by review group id and activity */
    progress: (group, act) => progress[`${group}:${act}`],
    record(group, act, score, total) {
      const key = `${group}:${act}`;
      if (!progress[key] || score >= progress[key].best) progress[key] = { best: score, total };
      backend.save("geoProg", progress);
    },
    doneSet: (group, act) => new Set(progress[`${group}:${act}`]?.done),
    markDone(group, act, sentence, total) {
      const key = `${group}:${act}`, done = new Set(progress[key]?.done).add(sentence);
      progress[key] = { done: [...done], total };
      backend.save("geoProg", progress);
    },
    /* right and wrong counts for each question */
    answer(question, correct) {
      const a = answers[question] ??= { right: 0, wrong: 0 };
      a[correct ? "right" : "wrong"]++;
      backend.save("geoAns", answers);
    }
  };
})();
