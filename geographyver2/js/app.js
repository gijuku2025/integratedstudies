let CHAPTERS=[],C,ch,part=0,mode="keys",grp=0,act="quiz";
function home(){
 endSession();stop();pop.hidden=true;C=null;
 app.replaceChildren(h("header",{},h("div",{className:"globe"}),h("h1",{innerHTML:"Junior High<br>Geography"}),h("p",{textContent:"章を選んでください"})),
 h("main",{},h("div",{className:"row"},btn(todayLabel(),study,"main")),h("div",{className:"grid"},Array.from({length:40},(_,i)=>{const c=CHAPTERS[i],locked=c?.shared===false,b=btn(i+1,()=>open(i),c&&!locked?"open":locked?"locked":"");b.disabled=!c||locked;b.append(...[progressBar(c)].flat());if(locked)b.append(h("span",{className:"lock",textContent:"🔒"}));b.ariaLabel=`第${i+1}章 ${locked?"まだ公開されていません":c?c.ja:"準備中"}`;return b}))));
}
const todayLabel=()=>{const p=Store.plan();return`単語帳（今日：復習${p.reviews.length}・新出${p.learn.length}）`};
const getJSON=async f=>{const r=await fetch(f,{cache:"no-cache"});if(!r.ok)throw Error(f+" not found");return r.json()};
const fail=e=>app.replaceChildren(h("main",{},h("p",{textContent:location.protocol=="file:"?"Open this app from its GitHub Pages address. Chapter files cannot load when index.html is opened directly.":"Could not load the chapter: "+e.message})));
async function open(i){
 if(CHAPTERS[i].shared===false)return;
 try{const d=await getJSON(CHAPTERS[i].file);
  C={id:d.id,dict:d.words,phrases:d.phrases||{},parts:d.parts.map(p=>[p.title,p.lines]),groups:d.review.map(g=>({id:g.id,keywords:g.keywords||[],from:g.from-1,to:g.to-1,quiz:g.questions,vocab:g.matching,gaps:g.gaps}))};
  Store.learnDict(d.words,d.phrases||{});ch=i;part=grp=0;mode="read";assignChapterWords();render()}catch(e){fail(e)}
}
const tabs=(names,cur,pick)=>h("nav",{},names.map((n,i)=>btn(n,()=>pick(i),i==cur?"on":"")));
function render(){
 endSession();stop();pop.hidden=true;
 const modes=["read","review","words"],top=h("div",{className:"top"},tabs(["読む","復習","単語帳"],modes.indexOf(mode),i=>{mode=modes[i];render()}));
 const main=h("main",{},top);
 app.replaceChildren(main);
 top.firstChild.prepend(btn("← 章を選ぶ",home));
 if(mode=="read")read(main,top);else if(mode=="words")studyHome(main,render);else review(main,top);
 scrollTo(0,0);
}
if(synth)synth.onvoiceschanged=()=>{const s=$("select");if(s&&!s.length)render()};
getJSON("data/chapters.json").then(async c=>{CHAPTERS=c;await Store.init(c);home()}).catch(fail);
