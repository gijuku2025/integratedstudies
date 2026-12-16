window.onerror=m=>{document.getElementById("app").insertAdjacentText("afterbegin","Something went wrong: "+m)};
const $=s=>document.querySelector(s),app=$("#app"),pop=$("#pop");
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
const h=(tag,props={},...kids)=>{const e=Object.assign(document.createElement(tag),props);e.append(...kids.flat(Infinity));return e};
const btn=(t,fn,cls="")=>h("button",{type:"button",textContent:t,onclick:fn,className:cls});
const key=t=>t.toLowerCase().replace(/^[^a-z0-9]+|[^a-z0-9%]+$/g,"");
const textOf=l=>Array.isArray(l)?l[0]:l;
