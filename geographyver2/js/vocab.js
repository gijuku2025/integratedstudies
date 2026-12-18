/* Key words, and words the app adds when a student misses them. */
const STOP = new Set("this there have than does also because with from that these those".split(" "));
const meaning = k => (Store.word(k)?.ja || Store.dictionary()[k] || "").split("|")[0];
const contentWords = (text, limit) => [...new Set(text.split(/\s+/).map(key).filter(k => k.length >= 4 && !STOP.has(k) && C.dict[k]))].slice(0, limit);
const lineWith = (k, lines) => lines.map(textOf).find(l => l.split(" ").some(t => key(t) == k || key(t) == k + "s")) || "";
const groupLines = g => C.parts.slice(g.from, g.to + 1).flatMap(p => p[1]);

function notify(text, undo) {
  $("#toast")?.remove();
  const t = h("div", { id: "toast", lang: "ja", role: "status" }, text, undo ? btn("取り消す", () => { undo(); t.remove() }) : []);
  document.body.append(t); setTimeout(() => t.remove(), 7000);
}

/* Add the content words from missed items to the word list, and tell the student. */
function addMissed(texts, limitEach, lines) {
  const added = [];
  texts.forEach(t => contentWords(t, limitEach).forEach(k => { if (Store.addWord(k, C.dict[k], "missed", lineWith(k, lines))) added.push(k) }));
  if (added.length) notify(`苦手な単語を単語帳に追加しました：${added.join("、")}`, () => Store.removeWords(added));
  return added;
}

const wordStatus = k => { const w = Store.word(k); return !w ? "" : w.state == "learn" ? (w.introduced ? "学習中" : "学習まち") : Store.isLearned(k) ? "習得ずみ" : "復習中" };

/* The chapter's key words are the student's list: they are added the first time the chapter is opened. */
function assignChapterWords() {
  let added = 0;
  C.groups.forEach(g => (g.keywords || []).forEach(k => { if (Store.addWord(k, C.dict[k], "pack", lineWith(k, groupLines(g)))) added++ }));
  return added;
}

function keysView(main) {
  main.append(h("p", { lang: "ja", textContent: "この章の重要単語です。「単語帳」で毎日少しずつ学習します。" }));
  C.groups.forEach(g => {
    main.append(h("div", { className: "panel" }, h("h2", { textContent: `${ch + 1}-${g.from + 1} 〜 ${ch + 1}-${g.to + 1}` }),
      ...(g.keywords || []).map(k => h("div", { className: "line" }, btn("▶", () => speak(k)), h("b", { textContent: k }), h("span", { lang: "ja", textContent: meaning(k) }), h("small", { lang: "ja", textContent: wordStatus(k) })))));
  });
}

/* Furigana for a dictionary entry such as "広い、大きい|ひろい|おおきい": the kana alternatives are the readings. */
const isKanji = c => /[\u4E00-\u9FFF\u3005]/.test(c);
const hira = s => s.replace(/[\u30A1-\u30F6]/g, c => String.fromCharCode(c.charCodeAt(0) - 96));
const esc = s => s.replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
const ruby = (text, reading) => `<ruby>${esc(text)}<rt>${esc(reading)}</rt></ruby>`;

function alignRuby(segment, reading) {
  const chars = [...segment], first = chars.findIndex(isKanji), last = chars.findLastIndex(isKanji);
  const lead = chars.slice(0, first).join(""), core = chars.slice(first, last + 1).join(""), tail = chars.slice(last + 1).join("");
  let r = hira(reading); const plainLead = hira(lead.replace(/[～~]/g, ""));
  if (plainLead && r.startsWith(plainLead)) r = r.slice(plainLead.length);
  if (tail && r.endsWith(hira(tail))) r = r.slice(0, r.length - tail.length);
  const parts = core.match(/[\u4E00-\u9FFF\u3005]+|[^\u4E00-\u9FFF\u3005]+/g);
  const m = r.match(new RegExp("^" + parts.map(p => isKanji(p[0]) ? "(.+?)" : hira(p).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("") + "$"));
  if (!m) return null;
  let i = 1;
  return esc(lead) + parts.map(p => isKanji(p[0]) ? ruby(p, m[i++]) : esc(p)).join("") + esc(tail);
}

function rubyHtml(entry) {
  const [shown, ...alts] = entry.split("|"), readings = alts.filter(a => /^[\u3041-\u3096\u30A1-\u30FA\u30FC]+$/.test(a));
  let used = 0;
  return shown.split("、").map(segment => {
    const [main, ...note] = segment.split("（"), tail = note.length ? "（" + note.join("（") : "";
    const withNote = esc(tail).replace("複数", ruby("複数", "ふくすう")).replace("疑問", ruby("疑問", "ぎもん"));
    if (![...main].some(isKanji)) return esc(main) + withNote;
    const reading = readings[used++];
    return (reading && alignRuby(main, reading) || esc(main)) + withNote;
  }).join("、");
}
