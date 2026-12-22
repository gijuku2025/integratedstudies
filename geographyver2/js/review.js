const ACTS=["quiz","match","order","gap"],ACT_NAMES=["問題","組み合わせ","並べかえ","リスニング"];
const gid=()=>C.groups[grp].id;
const record=(act,score,total)=>Store.attempt(gid(),act,score,total);
const ROUND={quiz:5,match:6,order:5};            // a round: 5 questions, 6 pairs, 5 sentences (listening: every blank in the section)
const finished=(group,act)=>Store.mastered(group,act);
const verdict=(score,total)=>passed(score,total)?"✓ 習得！（80%以上）":`あと${need(total)-score}問で習得（80%）`;
const verdictEl=(score,total)=>h("p",{lang:"ja",className:(passed(score,total)?"ok":"bad")+" big",textContent:verdict(score,total)});
function progressBar(c){
 if(!c?.sections)return[];
 const n=c.sections.reduce((t,s)=>t+ACTS.filter(a=>finished(s.id,a)).length,0);
 return h("i",{className:"bar"},h("i",{style:`width:${100*n/(c.sections.length*4)}%`}));
}
function review(main,top){
 const g=C.groups[grp],lines=C.parts.slice(g.from,g.to+1).flatMap(p=>p[1]);
 const box=h("div",{className:"panel"});
 top.append(tabs(C.groups.map(g=>`${ch+1}-${g.from+1} to ${ch+1}-${g.to+1}`),grp,i=>{grp=i;render()}),tabs(ACT_NAMES.map((n,i)=>n+(finished(gid(),ACTS[i])?" ✓":"")),ACTS.indexOf(act),i=>{act=ACTS[i];render()}));
 const p=Store.progress(gid(),act);
 if(p)main.append(h("p",{lang:"ja",textContent:`これまでの最高：${p.best} / ${p.total}　前回：${p.last} / ${p.lastTotal}　挑戦${p.attempts}回${p.mastered?"　習得ずみ ✓":"　（80%で習得）"}`}));
 main.append(box);
 if(act=="quiz")quiz(box,g);else if(act=="match")match(box,g);else if(act=="gap")gapFill(box,g,lines);else order(box,lines);
}
function quiz(box,g){
 const text=h("article",{className:"passage"},C.parts.slice(g.from,g.to+1).map(p=>h("p",{textContent:p[1].map(textOf).join(" ")}))),tg=btn("本文を見る",()=>{text.hidden=!text.hidden;tg.textContent=text.hidden?"本文を見る":"本文をかくす"});
 text.hidden=true;let n=0,score=0,qs=shuffle(g.quiz).slice(0,ROUND.quiz),full=true,wrong=[];const q=h("div");box.append(tg,text,h("hr"),q);
 (function next(){
  if(n==qs.length){
   if(full){record("quiz",score,n);addMissed(wrong.map(x=>x.q+" "+x.options[0]),3,groupLines(g))}
   const again=wrong;
   return q.replaceChildren(h("p",{className:"big",textContent:`${n}問中${score}問正解`}),full?verdictEl(score,n):h("p",{lang:"ja",textContent:"（やり直しは記録に入りません）"}),...again.length?[btn("間違えた問題をもう一度",()=>{qs=again;wrong=[];full=false;n=score=0;next()},"main")]:[],btn("全部もう一度",render));
  }
  const item=qs[n],{q:en,ja,options:opts}=item,j=h("p",{lang:"ja",textContent:ja,hidden:true});let done=false;
  const nx=btn("次へ",()=>{n++;next()},"main");nx.hidden=true;
  q.replaceChildren(h("p",{lang:"ja",textContent:"英語の質問を読んで、正しい答えを一つ選びましょう。"}),h("p",{textContent:`${n+1} / ${qs.length}問`}),h("p",{className:"big",textContent:en}),btn("日本語",()=>j.hidden=!j.hidden),j,
  ...shuffle(opts).map(o=>{const b=btn(o,()=>{if(done)return;done=true;nx.hidden=false;Store.answer(item.id,o==opts[0]);Store.countAnswers();if(o==opts[0]){score++;b.classList.add("ok")}else{wrong.push(item);b.classList.add("bad");[...q.querySelectorAll(".opt")].find(x=>x.textContent==opts[0]).classList.add("ok")}},"opt");return b}),nx);
 })();
}
function match(box,g,only){
 const pairs=only||shuffle(g.vocab).slice(0,ROUND.match),wrong=new Set;
 let left=pairs.length,picked;const msg=h("p",{textContent:"日本語のカードを、合う英語の横にドラッグしましょう。カードをタップしてから、わくをタップしてもできます。"});
 const slots=shuffle(pairs).map(([ja,en])=>{const s=h("button",{className:"slot",type:"button"});s.ja=ja;s.onclick=()=>picked&&drop(picked,s);return [h("div",{textContent:en}),s]});
 function drop(t,s){
  t.classList.remove("on");picked=null;
  if(s.done)return;
  Store.countAnswers();
  if(t.textContent==s.ja){s.textContent=s.ja;s.done=true;s.classList.add("ok");t.remove();if(!--left){
   const again=pairs.filter(([ja])=>wrong.has(ja));
   if(!only){record("match",pairs.length-wrong.size,pairs.length);addMissed(again.map(p=>p[1]),2,groupLines(g))}
   msg.textContent=`全部できました！まちがえずにできた組：${pairs.length-wrong.size} / ${pairs.length}`;
   box.append(only?h("p",{lang:"ja",textContent:"（やり直しは記録に入りません）"}):verdictEl(pairs.length-wrong.size,pairs.length));
   if(again.length)box.append(btn("間違えた組をもう一度",()=>{box.replaceChildren();match(box,g,again)},"main"));
   box.append(btn("新しい問題",render))}}
  else{wrong.add(t.textContent);s.classList.add("bad");setTimeout(()=>s.classList.remove("bad"),600)}
 }
 const tiles=shuffle(pairs).map(([ja])=>{const t=btn(ja,null,"tile");t.lang="ja";let x,y,moved;
  t.onpointerdown=e=>{x=e.clientX;y=e.clientY;moved=false;t.setPointerCapture(e.pointerId)};
  t.onpointermove=e=>{if(!t.hasPointerCapture(e.pointerId))return;const dx=e.clientX-x,dy=e.clientY-y;if(Math.hypot(dx,dy)>6)moved=true;if(moved){t.classList.add("on");t.style.transform=`translate(${dx}px,${dy}px)`}};
  t.onpointerup=e=>{if(!moved)return;t.style.pointerEvents="none";const s=document.elementFromPoint(e.clientX,e.clientY)?.closest(".slot");t.style.pointerEvents=t.style.transform="";if(s)drop(t,s);else t.classList.remove("on")};
  t.onclick=()=>{if(moved)return;picked?.classList.remove("on");picked=t;t.classList.add("on")};
  return t});
 box.append(msg,h("div",{className:"row"},tiles),h("div",{className:"pair"},slots.flat()));
}
function order(box,lines){
 const round=shuffle(lines.filter(l=>textOf(l).split(" ").length>2)).slice(0,ROUND.order);let n=0,score=0;
 if(!round.length)return box.append(h("p",{lang:"ja",textContent:"このセクションには、並べかえる文がありません。"}));
 (function next(){
  stop();
  if(n==round.length){record("order",score,n);return box.replaceChildren(h("p",{className:"big",textContent:`${n}問中${score}問正解`}),verdictEl(score,n),btn("全部もう一度",render,"main"))}
  const line=round[n],want=textOf(line);let first=true,solved=false;
  const ans=h("div",{className:"row drop"}),bank=h("div",{className:"row"}),msg=h("p",{role:"status"});
  let words=shuffle(want.split(" "));if(words.join(" ")==want)words.reverse();
  bank.append(...words.map(w=>{const b=btn(w,()=>{if(solved)return;(b.parentNode==bank?ans:bank).append(b);msg.textContent=msg.className=""});return b}));
  const check=btn("答え合わせ",()=>{
   if(solved)return;const ok=[...ans.children].map(b=>b.textContent).join(" ")==want;Store.countAnswers();
   msg.textContent=ok?"正解です！":"ちがいます。もう一度やってみましょう。";msg.className=ok?"ok":"bad";
   if(ok){solved=true;if(first)score++;check.disabled=true}else first=false},"main");
  box.replaceChildren(h("p",{className:"small",lang:"ja",textContent:`${n+1} / ${round.length}問`}),h("p",{textContent:"単語を正しい順番にタップしましょう。もう一度タップすると元にもどります。"}),btn("文を聞く",()=>speak(line)),ans,bank,
  h("div",{className:"row"},check,btn(n==round.length-1?"結果を見る":"次の文へ",()=>{n++;next()})),msg);
 })();
}
function gapFill(box,g,lines){
 const list=(g.gaps||[]).map(w=>w.toLowerCase()),used={},fields=[];
 const rows=lines.map(line=>{
  const tokens=textOf(line).split(" ");
  /* up to two blanks per line, favouring words not yet practised */
  const picks=tokens.map((t,i)=>[key(t),i]).filter(([k])=>list.length?list.includes(k):k.length>4).sort((a,b)=>(used[a[0]]||0)-(used[b[0]]||0)).slice(0,2);
  picks.forEach(([k])=>used[k]=(used[k]||0)+1);
  const els=tokens.map((t,i)=>{
   if(!picks.some(p=>p[1]==i))return h("span",{className:"w",textContent:t});
   const [,pre,answer,post]=t.match(/^([^A-Za-z0-9]*)(.*?)([^A-Za-z0-9%]*)$/);
   const inp=h("input",{className:"gap",autocomplete:"off",autocapitalize:"off",spellcheck:false,ariaLabel:"Missing word",onkeydown:e=>{if(e.key=="Enter")check()}});
   inp.setAttribute("autocorrect","off");inp.style.width=answer.length+3+"ch";inp.answer=answer;fields.push(inp);
   return h("span",{className:"w"},pre,inp,post);
  });
  const row=h("div",{className:"line"},btn("▶",()=>speak(line,els)),h("div",{},els.map(e=>[e," "])));
  row.play=done=>speak(line,els,done);return row;
 });
 const msg=h("p",{role:"status"}),bank=h("p",{hidden:true});let shown=false;
 bank.textContent=shuffle([...new Set(fields.map(f=>f.answer.toLowerCase()))]).join("  /  ");
 let counted=false;
 const check=()=>{
  const empty=fields.filter(f=>!f.value.trim());
  if(!counted&&!shown&&empty.length){msg.textContent="全部入力してから答え合わせしましょう。";empty[0].focus();return}
  let n=0;fields.forEach(f=>{const ok=key(f.value)==key(f.answer);n+=ok;f.classList.toggle("ok",ok);f.classList.toggle("bad",!ok)});Store.countAnswers(fields.length);
  msg.textContent=`${fields.length}問中${n}問正解`;retry.hidden=n==fields.length;
  msg.append(" ",counted||shown?h("span",{lang:"ja",textContent:"（やり直しは記録に入りません）"}):(counted=true,record("gap",n,fields.length),verdictEl(n,fields.length)));
  if(!shown)addMissed(fields.filter(f=>f.classList.contains("bad")).map(f=>f.answer),1,lines)};
 const retry=btn("間違えた所をもう一度",()=>{const bad=fields.filter(f=>f.classList.contains("bad"));bad.forEach(f=>{f.value="";f.classList.remove("bad")});bad[0]?.focus();retry.hidden=true});
 retry.hidden=true;
 const all=i=>rows[i]&&rows[i].play(()=>timers.push(setTimeout(()=>all(i+1),600)));
 const slow=btn("ゆっくり",()=>{Store.set("rate",Store.rate<.8?.85:.65);slow.className=Store.rate<.8?"on":""},Store.rate<.8?"on":"");
 box.append(h("p",{textContent:"英語を聞いて、ぬけている単語を入力しましょう。"}),h("div",{className:"row"},btn("全部聞く",()=>all(0),"main"),btn("止める",stop),slow,btn("単語のヒント",()=>bank.hidden=!bank.hidden)),bank,...rows,
 h("div",{className:"row"},btn("答え合わせ",check,"main"),btn("答えを見る",()=>fields.forEach(f=>{shown=true;f.value=f.answer;f.classList.remove("bad")})),retry,btn("全部もう一度",render)),msg);
}
