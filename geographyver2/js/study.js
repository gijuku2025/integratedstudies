function study(){
 stop();pop.hidden=true;C=null;
 const main=h("main",{},h("nav",{},btn("← 章を選ぶ",home)));
 app.replaceChildren(main);words(main,study);
}
function words(main,redraw=render){
 const box=h("div",{className:"panel"});main.append(box);
 const keys=Store.wordKeys();
 if(!keys.length)return box.append("単語帳は空です。「読む」で単語をタップして追加しましょう。");
 const card=(k,toEn)=>({k,toEn});
 const start=ks=>{
  const q=shuffle(ks.flatMap(k=>[card(k,true),card(k,false)])),missed=new Set,dueAtStart=new Set(ks.filter(Store.isDue));
  (function next(){
   const c=q.shift();if(!c)return redraw();
   const w=Store.word(c.k),alts=w.ja.split("|"),ja=alts[0];
   const inp=h("input",{autocomplete:"off",autocapitalize:"off",spellcheck:false,lang:c.toEn?"en":"ja",placeholder:c.toEn?`英語で入力（最初の文字は ${c.k[0]}）`:"日本語で入力"});
   const out=h("div");let answered=false;
   const norm=s=>s.normalize("NFKC").toLowerCase().replace(/[\s～~〜。、.,]|\(.*?\)/g,"");
   const grade=ok=>{
    if(!ok){missed.add(c.k);Store.review(c.k,0,0);q.push(c)}
    /* move up one level only when the word was due and both directions were right */
    else if(dueAtStart.has(c.k)&&!missed.has(c.k)&&!q.some(x=>x.k==c.k)){const box=Math.min(w.box+1,4);Store.review(c.k,box,Store.nextDue(box))}
    next()};
   const check=()=>{
    if(answered||!inp.value.trim())return;answered=true;
    const good=c.toEn?[c.k]:[...alts,...ja.split(/[、（]/)],ok=good.some(a=>norm(a)==norm(inp.value));
    out.replaceChildren(h("p",{className:ok?"ok":"bad",textContent:(ok?"正解：":"答え：")+(c.toEn?c.k:ja)}),btn("次へ",()=>grade(ok),"main"),...ok?[]:[btn("私の答えも正しい",()=>grade(true))]);
    if(c.toEn)speak(c.k);
   };
   inp.onkeydown=e=>{if(e.key=="Enter"&&!e.isComposing){e.preventDefault();check()}};
   box.replaceChildren(h("p",{textContent:`のこり${q.length+1}枚`}),h("p",{className:"big",textContent:c.toEn?ja:c.k}),inp,h("div",{className:"row"},btn("答え合わせ",check,"main")),out);
   inp.focus();
  })();
 };
 const due=keys.filter(Store.isDue);
 box.append(h("p",{textContent:`保存した単語：${keys.length}　今日の復習：${due.length}`}),h("div",{className:"row"},due.length?btn("今日の単語を復習",()=>start(due),"main"):[],btn("全部練習する",()=>start(keys))),
 ...keys.map(k=>h("div",{className:"row"},btn("削除",()=>{Store.removeWord(k);redraw()}),h("b",{textContent:k}),Store.word(k).ja.split("|")[0])));
}
