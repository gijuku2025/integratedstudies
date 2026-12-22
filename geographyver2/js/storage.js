/* All saving goes through Store. To move to an online database, replace `backend`
   (and keep the Store functions as they are). */
const backend = {
  load: async (key, fallback) => { try { return JSON.parse(localStorage[key]) ?? fallback } catch { return fallback } },
  save: (key, value) => { try { localStorage[key] = JSON.stringify(value) } catch {} }
};

/* A short, stable id for a sentence: the same text always gives the same id. */
const sid = text => { let x = 5381; for (const c of text) x = (x * 33 ^ c.charCodeAt(0)) >>> 0; return "s" + x.toString(36) };

/* 80% of a round, as a whole number of answers: 5 -> 4, 6 -> 5, 14 -> 12 */
const need = total => Math.ceil(total * 4 / 5);
const passed = (score, total) => total > 0 && score >= need(total);
const INTERVALS = [1, 2, 4, 8, 16, 30, 60];   // days until the next review, by level (level 6 = learned)
const NEW_PER_DAY = 5, REVIEWS_PER_DAY = 10;
const dayKey = (d = new Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const Store = (() => {
  let settings = { rate: .85, voice: "" }, words = {}, progress = {}, answers = {}, dict = {}, days = {}, log = [], events = [], daily = {};
  const startOfDay = offset => { const d = new Date; d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + offset); return d.getTime() };
  const saveWords = () => backend.save("geoWords", words);
  const fresh = (ja, src, example) => ({ ja, src, example, added: Date.now(), state: "learn", stage: 1, introduced: null, relearn: false, lapses: 0,
    rec: { box: 0, due: 0 }, prod: { box: 0, due: 0 } });

  /* Older versions saved progress by position ("0:1:quiz"). Convert to permanent ids. */
  function migrate(chapters) {
    let changed = false;
    for (const key of Object.keys(progress)) {
      const old = key.match(/^(\d+):(\d+):(\w+)$/);
      if (old) {
        const group = chapters[+old[1]]?.sections?.[+old[2]]?.id;
        if (group) {
          let entry = progress[key];
          if (entry.done) entry = { ...entry, done: entry.done.map(sid) };
          progress[`${group}:${old[3]}`] ??= entry;
        }
      } else if (!/^\d+:n$/.test(key)) continue;
      delete progress[key]; changed = true;
    }
    /* scores from before attempts were counted: keep the best score; sentence-by-sentence word order progress cannot be converted */
    for (const key of Object.keys(progress)) {
      const e = progress[key];
      if (e.done) { delete progress[key]; changed = true }
      else if (e.attempts === undefined) { Object.assign(e, { attempts: 1, last: e.best, lastTotal: e.total, lastAt: 0, mastered: passed(e.best, e.total) }); changed = true }
    }
    if (changed) backend.save("geoProg", progress);
    /* Study lists from the first version: words never reviewed become new words. */
    let moved = false;
    for (const w of Object.values(words)) {
      if (w.rec) continue;
      const old = w.box || 0;
      Object.assign(w, fresh(w.ja, "self", ""), { state: old > 0 ? "review" : "learn" });
      if (old > 0) { w.rec = { box: old - 1, due: w.due || 0 }; w.prod = { ...w.rec }; }
      delete w.box; delete w.due; moved = true;
    }
    if (moved) saveWords();
  }

  const keys = () => Object.keys(words).filter(k => words[k].ja);
  const rank = k => ({ missed: 0, pack: 1, self: 2 })[words[k].src] ?? 2;

  return {
    async init(chapters) {
      settings = await backend.load("geoSet", settings);
      words = await backend.load("geoWords", {});
      progress = await backend.load("geoProg", {});
      answers = await backend.load("geoAns", {});
      dict = await backend.load("geoDict", {});
      days = await backend.load("geoDays", {});
      log = await backend.load("geoLog", []);
      events = await backend.load("geoEvents", []);
      daily = await backend.load("geoDaily", {});
      migrate(chapters);
    },
    /* settings */
    get rate() { return settings.rate },
    get voice() { return settings.voice },
    set(name, value) { settings[name] = value; backend.save("geoSet", settings) },

    /* every word the student has met, so wrong answers on cards can be chosen from them */
    learnDict(...sources) { Object.assign(dict, ...sources); backend.save("geoDict", dict) },
    dictionary: () => dict,

    /* the word list. state: "learn" (new, being learned) or "review" (on the schedule) */
    word: k => words[k],
    wordKeys: keys,
    addWord(k, ja, src = "self", example = "") { if (words[k]) return false; words[k] = fresh(ja, src, example); saveWords(); return true },
    removeWord(k) { delete words[k]; saveWords() },
    removeWords(list) { list.forEach(k => delete words[k]); saveWords() },
    introduce(k) { words[k].introduced ??= dayKey(); saveWords() },
    setStage(k, n) { words[k].stage = n; saveWords() },
    graduate(k) {   // finished learning: first review is tomorrow
      Object.assign(words[k], { state: "review", stage: 1, relearn: false });
      words[k].rec = { box: 0, due: startOfDay(INTERVALS[0]) }; words[k].prod = { box: 0, due: startOfDay(INTERVALS[0]) };
      saveWords();
    },
    relearn(k) { Object.assign(words[k], { state: "learn", stage: 1, relearn: true, lapses: 0 }); saveWords() },
    schedule(k, dir, box) { words[k][dir] = { box, due: startOfDay(INTERVALS[box]) }; saveWords() },
    lapse(k, dir, box) { words[k][dir] = { box, due: 0 }; saveWords(); return ++words[k].lapses },
    isLearned: k => words[k].state == "review" && Math.min(words[k].rec.box, words[k].prod.box) >= 4,      // 16 days or more
    /* for the study screen: due cards, and how many words are in each stage */
    counts() {
      const r = { total: 0, fresh: 0, learning: 0, young: 0, mature: 0, dueCards: 0 };
      for (const k of keys()) {
        const w = words[k]; r.total++;
        if (w.state == "learn") r[w.introduced ? "learning" : "fresh"]++;
        else { r[Store.isLearned(k) ? "mature" : "young"]++; r.dueCards += ["rec", "prod"].filter(d => w[d].due <= Date.now()).length }
      }
      return r;
    },

    /* today's plan: up to 10 due review cards, and the words to learn (new ones are limited to 5 a day) */
    plan() {
      const today = dayKey(), review = keys().filter(k => words[k].state == "review"), learn = keys().filter(k => words[k].state == "learn");
      const due = review.flatMap(k => ["rec", "prod"].filter(d => words[k][d].due <= Date.now()).map(dir => ({ k, dir, due: words[k][dir].due }))).sort((a, b) => a.due - b.due);
      const resuming = learn.filter(k => words[k].introduced);
      const waiting = learn.filter(k => !words[k].introduced).sort((a, b) => rank(a) - rank(b) || words[a].added - words[b].added);
      const introducedToday = keys().filter(k => words[k].introduced == today && !words[k].relearn).length;
      return { reviews: due.slice(0, REVIEWS_PER_DAY), dueTotal: due.length, learn: [...resuming, ...waiting.slice(0, Math.max(0, NEW_PER_DAY - introducedToday))].slice(0, NEW_PER_DAY), waiting: waiting.length };
    },
    practiceCards: () => keys().filter(k => words[k].state == "review").flatMap(k => ["rec", "prod"].map(dir => ({ k, dir }))).sort(() => Math.random() - .5).slice(0, REVIEWS_PER_DAY),

    /* days on which the daily session was finished; weekends never break the streak */
    markDay(date = dayKey()) { days[date] = true; backend.save("geoDays", days) },
    dayDone: (date = dayKey()) => !!days[date],
    streak(from = new Date) {
      let n = 0;
      for (let i = 0, d = new Date(from); i < 400; i++, d.setDate(d.getDate() - 1)) {
        const done = !!days[dayKey(d)], weekend = [0, 6].includes(d.getDay());
        if (done) n++; else if (!weekend && !(i == 0)) break;
      }
      return n;
    },
    /* every answer on a study card, for the teacher dashboard later */
    logReview(word, kind, result) { log.push({ t: Date.now(), word, kind, result }); if (log.length > 3000) log.shift(); backend.save("geoLog", log); Store.countAnswers() },

    /* scores, keyed by review group id and activity */
    progress: (group, act) => progress[`${group}:${act}`],
    mastered: (group, act) => !!progress[`${group}:${act}`]?.mastered,
    /* one finished round: keeps the best and latest score, how many tries, and whether it has ever reached 80% */
    attempt(group, act, score, total) {
      const e = progress[`${group}:${act}`] ??= { best: 0, total, attempts: 0, mastered: false };
      e.attempts++; e.last = score; e.lastTotal = total; e.lastAt = Date.now();
      if (e.attempts == 1 || score / total >= e.best / e.total) { e.best = score; e.total = total }
      if (passed(score, total) && !e.mastered) { e.mastered = true; e.masteredAt = Date.now() }
      events.push({ t: Date.now(), type: "attempt", group, act, score, total }); if (events.length > 3000) events.shift();
      backend.save("geoProg", progress); backend.save("geoEvents", events);
      return e;
    },
    /* study time (seconds a student was really active) and answers given, for each day */
    addTime(kind, seconds) { const d = daily[dayKey()] ??= { seconds: {}, answers: 0 }; d.seconds[kind] = (d.seconds[kind] || 0) + seconds; backend.save("geoDaily", daily) },
    countAnswers(n = 1) { const d = daily[dayKey()] ??= { seconds: {}, answers: 0 }; d.answers += n; backend.save("geoDaily", daily) },
    dayStats: (date = dayKey()) => daily[date] || { seconds: {}, answers: 0 },
    todaySeconds: () => Object.values((daily[dayKey()] || { seconds: {} }).seconds).reduce((a, b) => a + b, 0),
    /* right and wrong counts for each question */
    answer(question, correct) {
      const a = answers[question] ??= { right: 0, wrong: 0 };
      a[correct ? "right" : "wrong"]++;
      backend.save("geoAns", answers);
    }
  };
})();
