/* The word list and the daily session: reviews first, then a few new words. */
let sessionRun = 0;                      // changes when a session is left, so an unfinished one stops
const endSession = () => sessionRun++;
const tokens = s => s.split(/[、,，・]/).map(x => x.replace(/[～~]/g, "").trim()).filter(Boolean);
const norm = s => s.normalize("NFKC").toLowerCase().replace(/[.,;:!?]/g, "").replace(/\s+/g, " ").trim();
function distance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] != b[j - 1]));
  return d[a.length][b.length];
}
/* ok, close (one letter wrong in a longer word) or wrong */
const gradeTyped = (typed, k) => { const a = norm(typed), b = norm(k); return a == b ? "ok" : b.length >= 5 && distance(a, b) <= 1 ? "close" : "wrong" };

/* two wrong choices that do not mean the same thing, taken from words the student has met */
function wrongChoices(k, kind) {
  const mine = tokens(meaning(k)), seen = new Set([meaning(k)]), out = [];
  for (const w of shuffle(Object.keys(Store.dictionary()))) {
    const m = meaning(w);
    if (w == k || !m || m.startsWith("～") || /^[0-9]/.test(m) || /^[0-9]/.test(w) || seen.has(m) || tokens(m).some(t => mine.includes(t))) continue;
    seen.add(m); out.push(kind == "ja" ? m : w);
    if (out.length == 2) return out;
  }
  return null;
}

function card(box, { kind, k, label }) {
  const choice = kind == "choose-ja" || kind == "choose-en";
  if (choice && !wrongChoices(k, "ja")) kind = "type-hint";     // too few other words to choose from
  return new Promise(resolve => {
    const w = Store.word(k), ja = meaning(k), el = h("div", { className: "study" });
    el.dataset.word = k; el.dataset.kind = kind;
    box.replaceChildren(h("p", { className: "small", lang: "ja", textContent: `${label} · ${choice ? "えらぶ" : "入力"}` }), el);
    const listen = btn("🔊 聞く", () => speak(k)), next = res => el.append(btn("次へ", () => resolve(res), "main"));
    const prompt = (text, lang, size = "big") => h("div", { className: size, lang, textContent: text });

    if (choice) {
      const toJa = kind == "choose-ja", answer = toJa ? ja : k, options = shuffle([answer, ...wrongChoices(k, toJa ? "ja" : "en")]);
      el.append(toJa ? prompt(k, "en", "jbig") : prompt(ja, "ja"), toJa ? listen : []);
      options.forEach(o => el.append(btn(o, () => {
        if (el.locked) return; el.locked = true;
        const buttons = [...el.querySelectorAll(".opt")];
        buttons.find(b => b.textContent == answer).classList.add("ok");
        if (o == answer) setTimeout(() => resolve("ok"), 700); else { buttons.find(b => b.textContent == o).classList.add("bad"); next("wrong") }
      }, "opt")));
      if (toJa) speak(k);
    } else {   // typed: "type-hint", "type-ear" (hear it) or "type-prod" (review)
      const ear = kind == "type-ear";
      const inp = h("input", { autocomplete: "off", autocapitalize: "off", spellcheck: false, lang: "en", ariaLabel: "English" });
      let result = null;
      const check = () => {
        if (result || !inp.value.trim()) return;
        result = gradeTyped(inp.value, k);
        el.append(h("p", { lang: "ja", className: (result == "wrong" ? "bad" : "ok") + " big", textContent: `${result == "ok" ? "✓" : result == "close" ? "おしい！ 正しいつづり：" : "✗ 答え："} ${k} = ${ja}` }));
        next(result); speak(k);
      };
      inp.onkeydown = e => { if (e.key == "Enter" && !e.isComposing) { e.preventDefault(); result ? resolve(result) : check() } };
      el.append(ear ? listen : prompt(ja, "ja"), kind == "type-hint" ? h("p", { lang: "ja", textContent: `最初の文字：${k[0]}` }) : [], inp, h("div", { className: "row" }, btn("答え合わせ", check, "main")));
      if (ear) speak(k); inp.focus();
    }
  });
}

/* the word in its sentence from the reading, with the word highlighted */
function highlight(sentence, k) {
  const tokens = sentence.split(" "), want = k.split(" ");
  const at = tokens.findIndex((_, i) => want.every((w, j) => { const t = key(tokens[i + j] || ""); return j == want.length - 1 ? forms(w).includes(t) : t == w }));
  return tokens.flatMap((t, i) => {
    if (at < 0 || i < at || i >= at + want.length) return [t, " "];
    const [, pre, core, post] = t.match(/^([^A-Za-z0-9]*)(.*?)([^A-Za-z0-9%]*)$/);      // keep punctuation outside the highlight
    return [pre, h("mark", { textContent: core }), post, " "];
  });
}

/* the first meeting with a new word: its meaning, its sentence and its sound */
function meet(box, k, i, n) {
  return new Promise(resolve => {
    const w = Store.word(k), el = h("div", { className: "study" });
    el.dataset.word = k; el.dataset.kind = "intro";
    el.append(h("div", { className: "jbig", lang: "en", textContent: k }), h("div", { className: "big", lang: "ja", textContent: meaning(k) }),
      ...w.example ? [h("p", { className: "small", lang: "ja", textContent: "リーディングより：" }), h("p", { className: "passage", lang: "en" }, ...highlight(w.example, k)), btn("▶ 文を聞く", () => speak(w.example))] : [],
      h("p", { lang: "ja", textContent: "声に出して言ってみましょう。" }),
      h("div", { className: "row" }, btn("🔊 聞く", () => speak(k)), btn(i < n - 1 ? "次の単語へ" : "練習をはじめる", () => resolve(), "main")));
    box.replaceChildren(h("p", { className: "small", lang: "ja", textContent: `新しい単語 ${i + 1} / ${n}` }), el);
    speak(k);
  });
}

/* Practice steps for a new word: choose the meaning, choose the word, type it with a hint, type it from hearing it.
   Cards are mixed with other words; a word comes back a few cards later, sooner after a mistake. */
const STEPS = [null, "choose-ja", "choose-en", "type-hint", "type-ear"];
async function learn(box, keys, alive) {
  if (!keys.length) return;
  const fresh = keys.filter(k => !Store.word(k).introduced);
  for (const [i, k] of fresh.entries()) { await meet(box, k, i, fresh.length); if (!alive()) return; Store.introduce(k) }
  const queue = shuffle(keys.map(k => ({ k, step: Math.max(1, Store.word(k).stage || 1) })));
  let remaining = keys.length;
  while (queue.length) {
    const it = queue.shift();
    const res = await card(box, { kind: STEPS[it.step], k: it.k, label: `新しい単語　のこり${remaining}語` });
    if (!alive()) return;
    Store.logReview(it.k, STEPS[it.step], res);
    it.step = res == "wrong" ? Math.max(1, it.step - 1) : it.step + 1;
    if (it.step > 4) { Store.graduate(it.k); remaining--; continue }
    Store.setStage(it.k, it.step);
    queue.splice(Math.min(res == "wrong" ? 3 : 4, queue.length), 0, it);
  }
}

/* a mistake drops a card one level (two if it was well known) and the card comes back later in the same session */
function afterReview(c, res, queue, practice) {
  const w = Store.word(c.k);
  if (res == "wrong") {
    if (!practice && c.first) {
      const box = w[c.dir].box, lower = box >= 4 ? box - 2 : Math.max(0, box - 1);
      Store.logReview(c.k, c.dir, "wrong");
      if (Store.lapse(c.k, c.dir, lower) >= 3) { Store.relearn(c.k); return queue.splice(0, queue.length, ...queue.filter(x => x.k != c.k)) }
    }
    return queue.push({ ...c, first: false });
  }
  if (practice) return;
  const box = w[c.dir].box;
  Store.logReview(c.k, c.dir, res);
  if (res == "ok" && c.first) Store.schedule(c.k, c.dir, Math.min(box + 1, 6)); else Store.schedule(c.k, c.dir, box);   // "close" keeps the level
}

async function session(box, plan, redraw, practice) {
  box.className = "panel cen";
  const mine = ++sessionRun, alive = () => mine == sessionRun, queue = plan.reviews.map(c => ({ ...c, first: true }));
  while (queue.length) {
    const c = queue.shift();
    const res = await card(box, { kind: c.dir == "rec" ? "choose-ja" : "type-prod", k: c.k, label: `復習　のこり${queue.length + 1}枚` });
    if (!alive()) return;
    afterReview(c, res, queue, practice);
  }
  await learn(box, plan.learn, alive);
  if (!alive()) return;
  if (!practice) Store.markDay();
  box.replaceChildren(h("p", { className: "big", lang: "ja", textContent: "今日の学習はおわり！" }), h("p", { lang: "ja", textContent: `連続：${Store.streak()}日（平日）　今日の学習時間：${studyTime()}` }), btn("もどる", redraw, "main"));
}

const studyTime = () => { const s = Store.todaySeconds(); return s < 60 ? "1分未満" : `${Math.floor(s / 60)}分` };
function studyHome(main, redraw) {
  const plan = Store.plan(), n = Store.counts(), added = Store.wordKeys().filter(k => Store.word(k).src != "pack"), box = h("div");
  const stat = (num, text) => h("div", { className: "stat" }, h("b", { textContent: num }), h("span", { lang: "ja", textContent: text }));
  const action = (title, sub, fn, cls) => { const b = h("button", { type: "button", className: "action " + cls, onclick: fn }, h("span", { lang: "ja", textContent: title }), h("small", { lang: "ja", textContent: sub })); return b };
  const seg = (count, color) => h("i", { style: `width:${n.total ? 100 * count / n.total : 0}%;background:${color}` });
  const dot = (color, text) => h("span", { lang: "ja", style: `--c:${color}`, textContent: text });
  const todo = plan.reviews.length + plan.learn.length, practice = Store.practiceCards(), begin = fn => () => { [...main.children].forEach(e => { if (e != box) e.remove() }); fn() };

  main.append(h("div", { className: "stats" }, stat(n.dueCards, "今日の復習カード"), stat(n.fresh + n.learning, "まだ学習していない単語"), stat(n.young + n.mature, "学習ずみの単語")),
    h("div", { className: "panel" }, h("div", { className: "wbar" }, seg(n.mature, "var(--land)"), seg(n.young, "var(--sea)"), seg(n.learning, "#e0a017")),
      h("div", { className: "legend" }, dot("var(--land)", `習得ずみ ${n.mature}`), dot("var(--sea)", `復習中 ${n.young}`), dot("#e0a017", `学習中 ${n.learning}`), dot("#d5e1f2", `新しい ${n.fresh}`))));
  main.append(box);
  if (!n.total) box.append(h("p", { lang: "ja", textContent: "まだ単語がありません。章を開くと、その章の単語が自動で追加されます。" }));
  else {
    box.append(h("h2", { lang: "ja", className: "sec", textContent: "今日の学習" }), h("div", { className: "row" },
      action("今日の学習をはじめる", todo ? `復習 ${plan.reviews.length}枚 ＋ 新しい単語 ${plan.learn.length}語` : Store.dayDone() ? "今日の分は終わりました！" : "今日の分はありません",
        begin(() => session(box, plan, redraw)), "main"),
      action("もっと練習する", "学習ずみの単語を練習（スケジュールには影響しません）", begin(() => session(box, { reviews: practice, learn: [] }, redraw, true)), "")),
      h("p", { lang: "ja", className: "small", textContent: `連続：${Store.streak()}日（平日）　今日の学習時間：${studyTime()}` }));
    const [startBtn, moreBtn] = box.querySelectorAll(".action");
    startBtn.disabled = !todo; moreBtn.disabled = !practice.length;
    if (plan.dueTotal > plan.reviews.length) box.append(h("p", { lang: "ja", className: "small", textContent: `のこりの復習${plan.dueTotal - plan.reviews.length}枚は、あとの日にまわします。` }));
  }
  if (added.length) main.append(h("div", { className: "panel" }, h("h2", { lang: "ja", textContent: "苦手な単語（まちがえた単語は自動で追加されます）" }),
    ...added.map(k => h("div", { className: "row" }, btn("削除", () => { Store.removeWord(k); redraw() }), h("b", { textContent: k }), h("span", { lang: "ja", textContent: `${meaning(k)}　（${wordStatus(k)}）` })))));
}

function study() {
  endSession(); stop(); pop.hidden = true; C = null; Timer.set("words");
  const main = h("main", {}, h("nav", {}, btn("← 章を選ぶ", home)));
  app.replaceChildren(main); studyHome(main, study);
}
