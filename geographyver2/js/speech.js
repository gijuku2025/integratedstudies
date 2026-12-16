let run=0,timers=[],utter;
const A=window.AUDIO||{lines:{},words:{}},player=new Audio();
/* speech: picks the most natural English voice the device offers */
const synth=window.speechSynthesis;
const voices=()=>(synth?.getVoices()||[]).filter(v=>v.lang.startsWith("en"));
const score=v=>(/natural|neural|premium|enhanced/i.test(v.name)?8:0)+(/google us|samantha|ava|aria|jenny/i.test(v.name)?4:0)+(v.lang=="en-US"?2:0);
const voice=()=>voices().find(v=>v.name==Store.voice)||voices().sort((a,b)=>score(b)-score(a))[0];
function stop(){run++;timers.forEach(clearTimeout);timers=[];synth?.cancel();player.pause();document.querySelectorAll(".lit").forEach(e=>e.classList.remove("lit"))}
function speak(line,spans=[],done){
 stop();const id=run,text=textOf(line),words=text.split(" ");
 let pos=0;const starts=words.map(w=>{const s=pos;pos+=w.length+1;return s});
 const light=i=>spans.forEach((s,j)=>s.classList.toggle("lit",i==j));
 const at=c=>starts.findLastIndex(s=>s<=c);
 const end=()=>{if(id!=run)return;timers.forEach(clearTimeout);light(-1);done?.()};
 const tts=()=>{
 timers.forEach(clearTimeout);
 if(!synth)return;
 utter=new SpeechSynthesisUtterance(text);const v=voice();if(v)utter.voice=v;utter.lang=v?.lang||"en-US";utter.rate=Store.rate;
 let real=false;
 /* some voices never report word positions, so estimate until one does */
 utter.onstart=()=>{if(!real)timers=starts.map((s,i)=>setTimeout(()=>light(i),s*68/Store.rate))};
 utter.onboundary=e=>{if(id!=run||e.name=="sentence")return;real=true;timers.forEach(clearTimeout);light(at(e.charIndex))};
 utter.onend=end;synth.speak(utter);
 };
 const rec=Array.isArray(line)?[line[1]]:A.lines[text]||(A.words[text]&&[A.words[text]]);
 if(!rec)return tts();
 const [src,times]=rec,rate=Store.rate<.8?.75:1;
 player.src=src;player.defaultPlaybackRate=player.playbackRate=rate;
 player.onended=end;player.onerror=()=>id==run&&tts();
 timers.push(setInterval(()=>{const t=player.currentTime;if(!player.paused)light(times?times.findLastIndex(x=>x<=t):at(t/player.duration*text.length))},40));
 player.play().catch(()=>{});
}
