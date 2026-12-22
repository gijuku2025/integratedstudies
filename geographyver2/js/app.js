let COURSES=[],COURSE,CHAPTERS=[],C,ch,part=0,mode="read",grp=0,act="quiz";
function home(){
 endSession();stop();pop.hidden=true;C=null;Timer.set(null);
 app.replaceChildren(h("header",{},h("div",{className:"globe"}),h("h1",{innerHTML:COURSE.title.map(esc).join("<br>")}),h("p",{textContent:"章を選んでください"})),
 h("main",{},COURSES.length>1?h("div",{className:"row"},COURSES.map(c=>btn(c.ja,()=>loadCourse(c.id),c==COURSE?"on":""))):[],h("div",{className:"row"},btn(todayLabel(),study,"main"),btn(quizzesLabel(),quizzesPage,"main")),h("div",{className:"grid"},Array.from({length:40},(_,i)=>{const c=CHAPTERS[i],locked=c?.shared===false,b=btn(i+1,()=>open(i),c&&!locked?"open":locked?"locked":"");b.disabled=!c||locked;b.append(...[progressBar(c)].flat());if(locked)b.append(h("span",{className:"lock",textContent:"🔒"}));b.ariaLabel=`第${i+1}章 ${locked?"まだ公開されていません":c?c.ja:"準備中"}`;return b}))));
}
const sharedChapters=()=>CHAPTERS.map((c,i)=>[c,i]).filter(([c])=>c.shared!==false);
const quizzesLabel=()=>{let pending=0;sharedChapters().forEach(([c])=>c.sections.forEach(s=>ACTS.forEach(a=>{if(!finished(s.id,a))pending++})));return`クイズの記録（まだ${pending}）`};
const todayLabel=()=>{const p=Store.plan();return`単語帳（今日：復習${p.reviews.length}・新出${p.learn.length}）`};
const getJSON=async f=>{const r=await fetch(f,{cache:"no-cache"});if(!r.ok)throw Error(f+" not found");return r.json()};
const fail=e=>app.replaceChildren(h("main",{},h("p",{textContent:location.protocol=="file:"?"Open this app from its GitHub Pages address. Chapter files cannot load when index.html is opened directly.":"Could not load the chapter: "+e.message})));
async function open(i,target){
 if(CHAPTERS[i].shared===false)return;
 try{const d=await getJSON(CHAPTERS[i].file);
  C={id:d.id,dict:d.words,phrases:d.phrases||{},parts:d.parts.map(p=>[p.title,p.lines]),groups:d.review.map(g=>({id:g.id,keywords:g.keywords||[],from:g.from-1,to:g.to-1,quiz:g.questions,vocab:g.matching,gaps:g.gaps}))};
  Store.learnDict(d.words,d.phrases||{});ch=i;part=0;grp=target?.grp??0;act=target?.act??"quiz";mode=target?"review":"read";assignChapterWords();render()}catch(e){fail(e)}
}
const tabs=(names,cur,pick)=>h("nav",{},names.map((n,i)=>btn(n,()=>pick(i),i==cur?"on":"")));
function render(){
 endSession();stop();pop.hidden=true;
 Timer.set(mode=="read"?"read":mode=="words"?"words":act);
 const modes=["read","review","words"],top=h("div",{className:"top"},tabs(["読む","復習","単語帳"],modes.indexOf(mode),i=>{mode=modes[i];render()}));
 const main=h("main",{},top);
 app.replaceChildren(main);
 top.firstChild.prepend(btn("← 章を選ぶ",home));
 if(mode=="read")read(main,top);else if(mode=="words")studyHome(main,render);else review(main,top);
 scrollTo(0,0);
}
/* the student's own page: every section's four activities, what has been mastered (80%), and the scores */
let onlyPending=false;
function quizzesPage(){
 endSession();stop();pop.hidden=true;C=null;Timer.set(null);
 const main=h("main",{},h("nav",{},btn("← 章を選ぶ",home)));
 let total=0,done=0;
 const chapters=sharedChapters().map(([c,i])=>{
  const rows=c.sections.map((s,si)=>{
   const chips=ACTS.map((a,k)=>{total++;const p=Store.progress(s.id,a),m=!!p?.mastered;done+=m;
    const chip=h("button",{type:"button",className:"chip "+(m?"m":p?"t":""),onclick:()=>open(i,{grp:si,act:a})},h("b",{lang:"ja",textContent:ACT_NAMES[k]}),
     h("span",{lang:"ja",textContent:p?`${p.best} / ${p.total}${m?" ✓":""}`:"まだ"}),h("small",{lang:"ja",textContent:p?`前回 ${p.last} / ${p.lastTotal}・${p.attempts}回`:"はじめる"}));
    chip.dataset.state=m?"mastered":p?"tried":"new";return chip});
   if(onlyPending&&chips.every(x=>x.dataset.state=="mastered"))return null;
   return h("div",{className:"sec-row"},h("h3",{textContent:`${i+1}-${s.from}〜${i+1}-${s.to}`}),h("div",{className:"chips"},chips));
  }).filter(Boolean);
  return rows.length?h("div",{className:"panel"},h("h2",{lang:"ja",textContent:`第${i+1}章 ${c.ja}`}),rows):null;
 }).filter(Boolean);
 main.append(h("p",{lang:"ja",className:"big",textContent:`習得ずみ ${done} / ${total}`}),h("p",{lang:"ja",className:"small",textContent:"それぞれの活動で80%以上とると「習得」です。習得したあとも、何度でもできます。"}),
  btn(onlyPending?"ぜんぶ見る":"まだのものだけ見る",()=>{onlyPending=!onlyPending;quizzesPage()},onlyPending?"on":""),...chapters);
 if(!chapters.length)main.append(h("p",{lang:"ja",textContent:"まだのものはありません。すばらしい！"}));
 app.replaceChildren(main);scrollTo(0,0);
}
if(synth)synth.onvoiceschanged=()=>{const s=$("select");if(s&&!s.length)render()};
async function loadCourse(id){
 COURSE=COURSES.find(c=>c.id==id)||COURSES[0];
 try{localStorage.geoCourse=COURSE.id}catch{}
 CHAPTERS=await getJSON(COURSE.chapters);home();
}
getJSON("data/courses.json").then(async cs=>{
 COURSES=cs;let saved;try{saved=localStorage.geoCourse}catch{}
 COURSE=cs.find(c=>c.id==saved)||cs[0];CHAPTERS=await getJSON(COURSE.chapters);
 await Store.init(CHAPTERS);Timer.start();home();
}).catch(fail);
