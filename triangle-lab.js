
(() => {
'use strict';
const NS='http://www.w3.org/2000/svg';
const $=s=>document.querySelector(s);
const node=(t,a={},p)=>{const n=document.createElementNS(NS,t);Object.entries(a).forEach(([k,v])=>n.setAttribute(k,v));if(p)p.append(n);return n};
const txt=(p,x,y,s,a={})=>{const n=node('text',{x,y,'text-anchor':'middle',...a},p);n.textContent=s;return n};
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),rad=Math.PI/180;
const P=(x,y)=>({x,y}),lerp=(a,b,t)=>a+(b-a)*t;
const fmt=x=>Number(x.toFixed(1)).toString();
const colors=['#167da1','#b36b28','#7954b1'];
const style=document.createElement('style');
style.textContent=`
#geoLab[hidden],#workspaceRoot[hidden],.geoLegacy[hidden],#geoModes[hidden],#geoLab [hidden]{display:none!important}
#workspaceRoot{display:flex;flex-direction:column;align-items:stretch;gap:8px}
#workspaceRoot .sidePanel{flex-direction:row;align-items:center;flex-wrap:wrap;padding:7px;gap:8px}
#workspaceRoot .panelSection{flex-direction:row;align-items:center;flex-wrap:wrap;gap:4px}
#workspaceRoot .panelTitle,#workspaceRoot .panelHint,#workspaceRoot .panelDivider{display:none}
#workspaceRoot .buildButtons,#workspaceRoot .analysisButtons{flex-direction:row;flex-wrap:wrap;overflow:visible}
#workspaceRoot .buildButton,#workspaceRoot .sidePanel .tool,#workspaceRoot .panelAction{width:auto;white-space:nowrap;font-size:12px;padding:6px 9px}
#workspaceRoot .buildIcon,#workspaceRoot .sidePanel .tool svg{width:19px;height:19px}
#workspaceRoot .stage{width:100%}#workspaceRoot .inspector{flex-direction:column}
#geoNav{display:flex;gap:4px;flex-wrap:wrap}
#geoNav button[aria-pressed=true],#geoLab button[aria-pressed=true]{background:#e6f1f8;color:#17577d;border-color:#91bcd4}
#geoLab{display:flex;flex-direction:column;gap:8px;min-width:0}
.geoTop{display:flex;align-items:center;flex-wrap:wrap;gap:8px;background:white;border:1px solid #d6e3eb;border-radius:12px;padding:8px 10px}
.geoTop label{font-size:12px;display:inline-flex;align-items:center;gap:5px;color:#415f70}
.geoTop input{accent-color:#2473ab}.geoTop .grow{flex:1}.geoStage{background:white;border:1px solid #d6e3eb;border-radius:14px;overflow:hidden;position:relative}
#geoBoard{display:block;width:100%;height:clamp(320px,65vh,740px);touch-action:none;user-select:none}
#geoBoard text{font:600 15px system-ui,sans-serif;fill:#435b6b;pointer-events:none}
#geoBoard .big{font-size:22px;font-weight:700}
#geoBoard .small{font-size:12px}
#geoBoard .geoVertex{cursor:grab;pointer-events:all;fill:#111;stroke:#111;stroke-width:1}
#geoBoard .geoVertex:active{cursor:grabbing}
#geoInfo{padding:10px 15px;border-top:1px solid #e5edf2;color:#567182;font-size:13px;min-height:42px}
.geoLengths{display:flex;flex-wrap:wrap;gap:12px;align-items:center}.geoLengths input{width:100px}
.geoLengths output{min-width:30px;font-variant-numeric:tabular-nums}
@media(max-width:720px){#geoBoard{height:55vh;min-height:300px}.geoLengths input{width:75px}#workspaceRoot .sidePanel{width:100%}#workspaceRoot .inspector{position:static;width:100%}}
`;
document.head.append(style);
const header=$('.appHeader'),legacyRoot=$('#workspaceRoot'),legacyMode=$('.modeTabs'),legacyActions=$('.headerActions'),legacyMore=$('.more');
[legacyMode,legacyActions,legacyMore].forEach(n=>n.classList.add('geoLegacy'));
const nav=document.createElement('nav');nav.id='geoNav';nav.setAttribute('aria-label','Geometry workspace');
nav.innerHTML='<button data-space="overlay" aria-pressed="true">Construction & overlays</button><button data-space="triangle" aria-pressed="false">Triangles</button>';
header.insertBefore(nav,legacyMode);
const lab=document.createElement('section');lab.id='geoLab';lab.hidden=true;
lab.innerHTML=`
<div class="geoTop">
<button data-kind="sum" aria-pressed="true">Angle sum</button><button data-kind="inequality" aria-pressed="false">Triangle inequality</button>
<span class="grow"></span><label><input id="geoMeasure" type="checkbox"> Measurements</label><label><input id="geoGrid" type="checkbox"> Grid & snap</label>
<button id="geoAction">Bring angles together</button><button id="geoReset">Reset</button>
</div>
<div class="geoTop" id="geoLengthBar" hidden><div class="geoLengths">
<label>Base <input data-length="0" type="range" min="1" max="30" step=".1" value="12"><output>12</output></label>
<label>Left <input data-length="1" type="range" min="1" max="20" step=".1" value="9"><output>9</output></label>
<label>Right <input data-length="2" type="range" min="1" max="20" step=".1" value="8"><output>8</output></label>
</div><span class="grow"></span><button id="geoTry">Try closing</button></div>
<div class="geoStage"><svg id="geoBoard" viewBox="0 0 900 520" aria-label="Interactive triangle. Drag the vertices or hinged rods." role="group"></svg><div id="geoInfo" aria-live="polite"></div></div>`;
legacyRoot.after(lab);
const board=$('#geoBoard'),measure=$('#geoMeasure'),grid=$('#geoGrid'),action=$('#geoAction'),info=$('#geoInfo');
const state={space:'overlay',kind:'sum',vertices:[P(240,335),P(660,335),P(420,105)],lengths:[12,9,8],hinges:[-1.0,-2.1],progress:0,explain:false};
let drag=null,animation=0;
const base=()=>[P(450-state.lengths[0]*rodScale()/2,240),P(450+state.lengths[0]*rodScale()/2,240)];
function angles(v){return v.map((p,i)=>{const a=v[(i+1)%3],b=v[(i+2)%3],u=P(a.x-p.x,a.y-p.y),w=P(b.x-p.x,b.y-p.y);return Math.acos(clamp((u.x*w.x+u.y*w.y)/(Math.hypot(u.x,u.y)*Math.hypot(w.x,w.y)||1),-1,1));})}
function wedgeParams(v,i){const p=v[i],a=v[(i+1)%3],b=v[(i+2)%3];let start=Math.atan2(a.y-p.y,a.x-p.x),end=Math.atan2(b.y-p.y,b.x-p.x);let d=(end-start+Math.PI*3)%(2*Math.PI)-Math.PI;if(d<0){start=end;d=-d}return {start,d}}
function wedge(p,start,d,r,color,opacity=1){
const a=P(p.x+r*Math.cos(start),p.y+r*Math.sin(start)),b=P(p.x+r*Math.cos(start+d),p.y+r*Math.sin(start+d));
node('path',{d:'M'+p.x+' '+p.y+' L'+a.x+' '+a.y+' A'+r+' '+r+' 0 0 1 '+b.x+' '+b.y+' Z',fill:color,'fill-opacity':.23*opacity,stroke:color,'stroke-width':2.2,opacity},board);
}
function line(a,b,color='#456172',width=4,extra={}){node('line',{x1:a.x,y1:a.y,x2:b.x,y2:b.y,stroke:color,'stroke-width':width,'stroke-linecap':'round',...extra},board)}
function handle(p,id,color,label){
node('circle',{cx:p.x,cy:p.y,r:19,fill:'transparent','data-handle':id,style:'cursor:grab'},board);
node('circle',{cx:p.x,cy:p.y,r:5.8,fill:'#111',class:'geoVertex','data-handle':id},board);
if(label)txt(board,p.x,p.y-17,label);
}
function drawGrid(){if(!grid.checked)return;for(let x=10;x<900;x+=20)line(P(x,0),P(x,520),'#eaf0f4',1);for(let y=5;y<520;y+=20)line(P(0,y),P(900,y),'#eaf0f4',1)}
function drawSum(){
const v=state.vertices,as=angles(v),t=state.progress;
node('polygon',{points:v.map(p=>p.x+','+p.y).join(' '),fill:'#eaf3f7','fill-opacity':.65,stroke:'#547386','stroke-width':4,'stroke-linejoin':'round'},board);
let target=-Math.PI;
if(t>0){line(P(340,459),P(560,459),'#667e8f',2,{opacity:t});}
v.forEach((p,i)=>{
const w=wedgeParams(v,i);
wedge(p,w.start,w.d,43,colors[i],1);
if(measure.checked){const a=w.start+w.d/2;txt(board,p.x+71*Math.cos(a),p.y+71*Math.sin(a)+5,fmt(as[i]/rad)+'°',{fill:colors[i]})}
if(t>0){
const delta=((target-w.start+Math.PI*3)%(2*Math.PI))-Math.PI;
wedge(P(lerp(p.x,450,t),lerp(p.y,459,t)),w.start+delta*t,w.d,62,colors[i],t);
}
target+=as[i];
handle(p,i,colors[i],['A','B','C'][i]);
});
if(t>.98){txt(board,450,494,measure.checked?'180°':'A straight angle',{class:'big'});}
info.textContent=t>.98?'The three corners fit together to form a straight angle. Drag a vertex to explore another triangle.':'Drag any corner. Change the triangle without changing the relationship among its angles.';
}
function rodScale(){const [b,l,r]=state.lengths;return Math.min(42,410/(b/2+Math.max(l,r)),205/Math.max(l,r));}
function tips(){const [a,b]=base(),l=state.lengths;return [P(a.x+l[1]*rodScale()*Math.cos(state.hinges[0]),a.y+l[1]*rodScale()*Math.sin(state.hinges[0])),P(b.x+l[2]*rodScale()*Math.cos(state.hinges[1]),b.y+l[2]*rodScale()*Math.sin(state.hinges[1]))]}
function closeSolution(){
const [b,l,r]=state.lengths;
const c=clamp((b*b+l*l-r*r)/(2*b*l),-1,1);
const d=clamp((b*b+r*r-l*l)/(2*b*r),-1,1);
return [-Math.acos(c),-Math.PI+Math.acos(d)];
}
function relation(){const order=[0,1,2].sort((a,b)=>state.lengths[a]-state.lengths[b]),l=order.map(i=>state.lengths[i]),gap=l[0]+l[1]-l[2];return {l,order,gap:Math.abs(gap)<1e-8?0:gap}}
function drawInequality(){
const [a,b]=base(),[c,d]=tips(),{l,order,gap}=relation();
line(a,b,colors[0],8);line(a,c,colors[1],8);line(b,d,colors[2],8);
const joined=dist(c,d)<.8;
if(!joined)line(c,d,'#a0aeb8',2,{'stroke-dasharray':'5 6'});
if(measure.checked){
[[a,b,0],[a,c,1],[b,d,2]].forEach(([u,v,i])=>txt(board,(u.x+v.x)/2,(u.y+v.y)/2+(i===0?25:-14),fmt(state.lengths[i])));
}
node('circle',{cx:a.x,cy:a.y,r:5.8,fill:'#111',stroke:'#111','stroke-width':1},board);
node('circle',{cx:b.x,cy:b.y,r:5.8,fill:'#111',stroke:'#111','stroke-width':1},board);
handle(c,0,colors[1],'');handle(d,1,colors[2],'');
if(state.explain){
const x=65,y=465,s=Math.min(35,490/Math.max(l[2],l[0]+l[1]));
line(P(x,y),P(x+l[2]*s,y),colors[order[2]],7);
line(P(x,y+27),P(x+l[0]*s,y+27),colors[order[0]],7);
line(P(x+l[0]*s,y+27),P(x+(l[0]+l[1])*s,y+27),colors[order[1]],7);
if(measure.checked)txt(board,650,482,fmt(l[0])+' + '+fmt(l[1])+(gap>0?' > ':gap<0?' < ':' = ')+fmt(l[2]),{class:'big'});
}
info.textContent=state.explain?(gap>0?'The two shorter rods together are longer than the longest. A triangle can close.':gap===0?'The rods can meet only in a straight line. There is no enclosed triangle.':'The two shorter rods together cannot reach the length of the longest. No triangle can close.'):(joined?'The endpoints meet. Change a rod length or pull a hinge apart.':'Swing the two hinged rods by dragging their tips. Change their lengths and see whether they can meet.');
}
function render(){board.replaceChildren();drawGrid();if(state.kind==='sum')drawSum();else drawInequality()}
function animate(from,to,apply,duration=550){
cancelAnimationFrame(animation);const start=performance.now();
function frame(now){const f=clamp((now-start)/duration,0,1),e=f*f*(3-2*f);apply(from.map((v,i)=>lerp(v,to[i],e)));render();if(f<1)animation=requestAnimationFrame(frame)}animation=requestAnimationFrame(frame);
}
function tryClose(){state.explain=true;animate(state.hinges.slice(),closeSolution(),v=>state.hinges=v)}
function reset(){cancelAnimationFrame(animation);state.vertices=[P(240,335),P(660,335),P(420,105)];state.lengths=[12,9,8];state.hinges=[-1,-2.1];state.progress=0;state.explain=false;syncLengths();action.textContent=state.kind==='sum'?'Bring angles together':'Compare lengths';render()}
function syncLengths(){lab.querySelectorAll('[data-length]').forEach(n=>{n.value=state.lengths[+n.dataset.length];n.nextElementSibling.value=fmt(+n.value)})}
function setKind(kind){cancelAnimationFrame(animation);state.kind=kind;drag=null;lab.querySelectorAll('[data-kind]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.kind===kind)));$('#geoLengthBar').hidden=kind==='sum';action.textContent=kind==='sum'?(state.progress>.5?'Return angles':'Bring angles together'):(state.explain?'Hide comparison':'Compare lengths');render()}
nav.addEventListener('click',e=>{const b=e.target.closest('[data-space]');if(!b)return;state.space=b.dataset.space;const old=state.space==='overlay';legacyRoot.hidden=!old;[legacyMode,legacyActions,legacyMore].forEach(n=>n.hidden=!old);lab.hidden=old;nav.querySelectorAll('button').forEach(n=>n.setAttribute('aria-pressed',String(n===b)));if(!old)render();else{cancelAnimationFrame(animation);drag=null;}});
lab.querySelectorAll('[data-kind]').forEach(b=>b.onclick=()=>setKind(b.dataset.kind));
measure.onchange=grid.onchange=render;
action.onclick=()=>{if(state.kind==='sum'){const end=action.textContent==='Return angles'?0:1;action.textContent=end?'Return angles':'Bring angles together';animate([state.progress],[end],v=>state.progress=v[0])}else{state.explain=!state.explain;action.textContent=state.explain?'Hide comparison':'Compare lengths';render()}};
$('#geoTry').onclick=()=>{tryClose();action.textContent='Hide comparison'};
$('#geoReset').onclick=reset;
lab.querySelectorAll('[data-length]').forEach(n=>n.oninput=()=>{cancelAnimationFrame(animation);state.lengths[+n.dataset.length]=+n.value;n.nextElementSibling.value=fmt(+n.value);render()});
function cursor(e){const p=board.createSVGPoint();p.x=e.clientX;p.y=e.clientY;return p.matrixTransform(board.getScreenCTM().inverse())}
board.addEventListener('pointerdown',e=>{const n=e.target.closest('[data-handle]');if(!n)return;cancelAnimationFrame(animation);drag={id:+n.dataset.handle,pointer:e.pointerId};board.setPointerCapture(e.pointerId);e.preventDefault()});
board.addEventListener('pointermove',e=>{if(!drag||drag.pointer!==e.pointerId)return;const p=cursor(e);
if(state.kind==='sum'){
let x=clamp(p.x,95,805),y=clamp(p.y,65,385);
if(grid.checked){x=10+Math.round((x-10)/20)*20;y=5+Math.round((y-5)/20)*20}
const v=state.vertices.slice();v[drag.id]=P(x,y);
const [a,b,c]=v;const twice=(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
if(Math.abs(twice)>1200&&v.every((p,i)=>dist(p,v[(i+1)%3])>35))state.vertices=v;
}else{
const a=base()[drag.id];let angle=Math.atan2(p.y-a.y,p.x-a.x);if(grid.checked)angle=Math.round(angle/(5*rad))*5*rad;
state.hinges[drag.id]=angle;
}render()});
function end(e){if(drag?.pointer===e.pointerId){drag=null;if(board.hasPointerCapture(e.pointerId))board.releasePointerCapture(e.pointerId)}}
board.addEventListener('pointerup',end);board.addEventListener('pointercancel',end);
render();
})();