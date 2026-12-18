function phraseMap(tokens){
 const keys=tokens.map(key),at=[];
 /* longest first; a phrase never runs across punctuation */
 Object.keys(C.phrases).sort((a,b)=>b.split(" ").length-a.split(" ").length).forEach(p=>{
  const want=p.split(" ");
  keys.forEach((_,i)=>{if(want.every((w,j)=>keys[i+j]==w&&!at[i+j]&&(j==want.length-1||!/[.,?!]$/.test(tokens[i+j]))))want.forEach((_,j)=>at[i+j]=p)});
 });
 return at;
}
function lineEl(line){
 const tokens=textOf(line).split(" "),at=phraseMap(tokens);
 const spans=tokens.map((t,i)=>{const go=()=>word(key(t),at[i],tokens.join(" "));return h("span",{className:at[i]?"w ph":"w",textContent:t,tabIndex:0,onclick:go,onkeydown:e=>{if(e.key=="Enter")go()}})});
 const el=h("div",{className:"line"},btn("▶",()=>speak(line,spans)),h("div",{},spans.map(s=>[s," "])));
 el.spans=spans;return el;
}
function entry(k,d,line=""){
 const add=btn(Store.word(k)?"単語帳に追加ずみ":"単語帳に追加",()=>{Store.addWord(k,d,"self",line);add.textContent="単語帳に追加ずみ"});
 return h("div",{},h("div",{className:"big",textContent:k}),h("div",{lang:"ja",className:"jaline",innerHTML:rubyHtml(d)}),add,btn("聞く",()=>speak(k)));
}
function word(k,phrase,line){
 const d=C.dict[k];if(!d)return;speak(k);
 pop.replaceChildren(...phrase?[entry(phrase,C.phrases[phrase],line),h("hr")]:[],entry(k,d,line),btn("閉じる",()=>pop.hidden=true));
 pop.hidden=false;
}
function read(main,top){
 const [title,lines]=C.parts[part],els=lines.map(lineEl);
 top.append(tabs(C.parts.map((p,i)=>`${ch+1}-${i+1}`),part,i=>{part=i;render()}));
 const all=i=>els[i]&&speak(lines[i],els[i].spans,()=>timers.push(setTimeout(()=>all(i+1),300)));
 const sel=h("select",{ariaLabel:"Voice",onchange:()=>{Store.set("voice",sel.value)}},voices().map(v=>h("option",{value:v.name,textContent:v.name})));
 sel.value=voice()?.name;sel.hidden=!!A.lines[textOf(lines[0])];
 const slow=btn("ゆっくり",()=>{Store.set("rate",Store.rate<.8?.85:.65);slow.className=Store.rate<.8?"on":""},Store.rate<.8?"on":"");
 main.append(h("div",{className:"panel"},h("h2",{textContent:title}),els,h("div",{className:"row"},btn("全部聞く",()=>all(0),"main"),btn("止める",stop),slow,sel)),
 h("p",{lang:"ja",textContent:"単語をタップすると意味が見られます。点線の単語は、まとまりの意味も見られます。"}));
 if(part<C.parts.length-1)main.append(btn("次のパートへ",()=>{part++;render()},"main"));
}
