// Lights on: one light is 20 MW. The same lights move between a map, a skyline and piles, so a reader can follow them.
import * as d3 from "./lib/d3.mjs";
import * as topojson from "./lib/topojson-client.mjs";
import {makeFind,NOPE,STATE as ST} from "./find.js";
const $=s=>document.querySelector(s),esc=s=>String(s??"").replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`),n0=d3.format(",.0f");
const gw=v=>v>=9950?n0(v/1000)+" GW":v>=1000?(v/1000).toFixed(1)+" GW":n0(v)+" MW",pct=(a,b)=>Math.round(100*a/b)+"%";
const still=matchMedia("(prefers-reduced-motion:reduce)");
const [D,us]=await Promise.all([d3.json("data/lights.json"),d3.json("lib/counties-10m.json")]).catch(e=>{$("#fail").style.display="block";$(".story").style.display="none";throw e});
const M=D.meta,S=D.sites,U=M.unit,cty=new Map(topojson.feature(us,us.objects.counties).features.map(f=>[f.id,f])),nation=topojson.feature(us,us.objects.nation),stMesh=topojson.mesh(us,us.objects.states,(a,b)=>a!==b),ctMesh=topojson.mesh(us,us.objects.counties,(a,b)=>a!==b);
const cen=new Map(),center=f=>{if(!cen.has(f)&&cty.has(f))cen.set(f,d3.geoCentroid(cty.get(f)));return cen.get(f)};
const HEX={lit:"#ffc266",dark:"#5f6d8c",un:"#b56be8",pow:"#35d6b8",miss:"#a8f2de"},rgb=h=>{const c=d3.rgb(h);return[c.r/255,c.g/255,c.b/255]},C=Object.fromEntries(Object.entries(HEX).map(([k,v])=>[k,rgb(v)]));

/* ---- the lights ---- */
const L=[];S.forEach((s,i)=>{s.i=i;let j=0;[["lb",0],["lc",1],["lu",2]].forEach(([k,t])=>{for(let a=0;a<s[k];a++)L.push({s:i,t,j:j++})});s.l=j});
const ND=L.length,PL=[...D.plants.filter(p=>p.xy),...D.miss.map(m=>({...m,miss:1,xy:center(m.f),l:Math.max(1,Math.round(m.mw/U))})).filter(p=>p.xy)];
PL.forEach((p,i)=>{for(let j=0;j<p.l;j++)L.push({p:i,t:3,j})});
const N=L.length,F=8,A=new Float32Array(N*F),B=new Float32Array(N*F),X=new Float32Array(N*F),seed=Float32Array.from({length:N},(_,i)=>(Math.sin(i*127.1)*43758.5453%1+1)%1); // x y r g b a size glow
const Q=17,buf=new Float32Array(N*Q);

/* ---- drawing ---- */
const cv=$("#gl"),bc=$("#base"),bx=bc.getContext("2d");let gl=cv.getContext("webgl",{alpha:false,antialias:false}),c2=null,uT,uR,uQ,uP,uM,uS;
function initGL(){const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);return o},p=gl.createProgram();
  gl.attachShader(p,sh(gl.VERTEX_SHADER,`attribute vec4 p,c0,c1,g;attribute float h;uniform vec2 r;uniform float d,t,m,s;varying vec4 v;varying float w;float ez(float x){return x<.5?4.*x*x*x:1.-pow(-2.*x+2.,3.)/2.;}
    void main(){float u=mix(ez(m),ez(clamp((m-h*.35)/.65,0.,1.)),s);vec2 q=mix(p.xy,p.zw,u);vec2 z=mix(g.xy,g.zw,u);vec4 c=mix(c0,c1,u);gl_Position=vec4(q.x/r.x*2.-1.,1.-q.y/r.y*2.,0.,1.);float tw=1.-.22*z.y*(.5+.5*sin(t*(.6+1.7*h)+h*40.));v=vec4(c.rgb,c.a*tw);w=z.y;gl_PointSize=z.x*d*(1.+3.2*z.y);}`));
  gl.attachShader(p,sh(gl.FRAGMENT_SHADER,`precision mediump float;varying vec4 v;varying float w;uniform float q;void main(){vec2 u=gl_PointCoord*2.-1.;float k=1.+3.2*w;vec2 a=abs(u)*k;float rd=length(a),bo=max(a.x,a.y);float core=mix(1.-smoothstep(.72,1.05,rd),1.-smoothstep(.70,.78,bo),q);float e=max(0.,1.-length(u));float halo=w*.34*e*e*e;float al=v.a*max(core,halo);vec3 col=mix(v.rgb,vec3(1.,.97,.9),core*w*.45);gl_FragColor=vec4(col*al,al*(1.-w));}`));
  gl.linkProgram(p);gl.useProgram(p);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,buf.byteLength,gl.DYNAMIC_DRAW);
  [["p",4,0],["c0",4,16],["c1",4,32],["g",4,48],["h",1,64]].forEach(([n,k,o])=>{const a=gl.getAttribLocation(p,n);gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,k,gl.FLOAT,false,Q*4,o)});
  uR=gl.getUniformLocation(p,"r");uT=gl.getUniformLocation(p,"t");uQ=gl.getUniformLocation(p,"q");uP=gl.getUniformLocation(p,"d");uM=gl.getUniformLocation(p,"m");uS=gl.getUniformLocation(p,"s");gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)}
if(gl)initGL();else c2=cv.getContext("2d");
cv.addEventListener("webglcontextlost",e=>e.preventDefault());cv.addEventListener("webglcontextrestored",()=>{initGL();size();upload();paint(performance.now())});

let W=0,H=0,dpr=1,R={},proj,pathN,pathS,pathC,wide=true,k0=1;
const cam={k:1,x:0,y:0},cA={...cam},cB={...cam};let sq=0,sqA=0,sqB=0,mA=1,mB=1,mp=1,lit=M.all,litA=M.all,litB=M.all,t0=0,dur=0,moving=false,stag=true;
function size(){W=$("#stage").clientWidth;H=$("#stage").clientHeight;dpr=Math.min(2,devicePixelRatio||1);wide=W>=900;for(const c of[cv,bc]){c.width=W*dpr;c.height=H*dpr}
  R=wide?{x:440,y:96,w:W-440-44,h:H-96-50}:{x:10,y:122,w:W-20,h:H*.5-122+22};
  proj=d3.geoAlbersUsa().fitExtent([[R.x,R.y+(wide?30:0)],[R.x+R.w,R.y+R.h]],nation);const g=d3.geoPath(proj);pathN=new Path2D(g(nation));pathS=new Path2D(g(stMesh));pathC=new Path2D(g(ctMesh));
  const b=g.bounds(nation);k0=Math.min(1.35,(b[1][0]-b[0][0])/800);S.forEach(s=>s.p=proj(s.xy));PL.forEach(s=>s.p=proj(s.xy));
  $("#hud").style.cssText=wide?`right:46px;top:66px`:`left:16px;top:62px`;$("#ov").setAttribute("viewBox",`0 0 ${W} ${H}`)}
function base(fastDraw){bx.setTransform(1,0,0,1,0,0);bx.clearRect(0,0,bc.width,bc.height);if(mp<.01)return;const d=dpr;bx.setTransform(d*cam.k,0,0,d*cam.k,d*cam.x,d*cam.y);bx.globalAlpha=mp;bx.fillStyle="#0e1422";bx.fill(pathN);if(cam.k>2&&!fastDraw){bx.strokeStyle="#1b2438";bx.lineWidth=.6/cam.k;bx.stroke(pathC)}bx.strokeStyle="#2c3750";bx.lineWidth=.9/cam.k;bx.stroke(pathS);bx.stroke(pathN);bx.globalAlpha=1}
let prog=1;
// both ends of a move go to the graphics card once; after that each frame only sends the time
function upload(){for(let i=0;i<N;i++){const o=i*F,b=i*Q;buf[b]=A[o];buf[b+1]=A[o+1];buf[b+2]=B[o];buf[b+3]=B[o+1];for(let j=0;j<4;j++){buf[b+4+j]=A[o+2+j];buf[b+8+j]=B[o+2+j]}buf[b+12]=A[o+6];buf[b+13]=A[o+7];buf[b+14]=B[o+6];buf[b+15]=B[o+7];buf[b+16]=seed[i]}if(gl)gl.bufferSubData(gl.ARRAY_BUFFER,0,buf)}
function paint(now){if(gl){gl.viewport(0,0,cv.width,cv.height);gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT);gl.uniform2f(uR,W,H);gl.uniform1f(uT,still.matches?0:now/1000);gl.uniform1f(uQ,sq);gl.uniform1f(uP,dpr);gl.uniform1f(uM,prog);gl.uniform1f(uS,stag?1:0);gl.drawArrays(gl.POINTS,0,N)}
  else{c2.setTransform(dpr,0,0,dpr,0,0);c2.clearRect(0,0,W,H);for(let i=0;i<N;i++){const o=i*F,a=X[o+5];if(a<.03)continue;c2.fillStyle=`rgba(${X[o+2]*255|0},${X[o+3]*255|0},${X[o+4]*255|0},${a})`;const z=X[o+6]*.8;c2.fillRect(X[o]-z/2,X[o+1]-z/2,z,z)}}}
const ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
function spots(t){const g=ease(t);for(let i=0;i<N;i++){const u=stag?ease(Math.max(0,Math.min(1,(t-seed[i]*.35)/.65))):g,o=i*F;for(let j=0;j<F;j++)X[o+j]=A[o+j]+(B[o+j]-A[o+j])*u}}
function at(t,full){const g=ease(t);prog=t;if(full||!gl)spots(t);const was=[cam.k,cam.x,cam.y,mp].join();for(const q in cam)cam[q]=cA[q]+(cB[q]-cA[q])*g;sq=sqA+(sqB-sqA)*g;mp=mA+(mB-mA)*g;lit=litA+(litB-litA)*g;if(full||was!==[cam.k,cam.x,cam.y,mp].join())base(t<1);hud()}
let last=0,vis=true;function frame(now){requestAnimationFrame(frame);if(!vis||document.hidden)return;if(moving){const t=dur?Math.min(1,(now-t0)/dur):1;at(t,t>=1);if(t>=1){moving=false;labels()}paint(now)}else if(!still.matches&&now-last>50){last=now;paint(now)}}
new IntersectionObserver(e=>vis=e[0].isIntersecting).observe($("#stage"));

/* ---- layouts ---- */
const set=(i,x,y,c,a,z,g)=>{const o=i*F;B[o]=x;B[o+1]=y;B[o+2]=c[0];B[o+3]=c[1];B[o+4]=c[2];B[o+5]=a;B[o+6]=z;B[o+7]=g},GA=Math.PI*(3-Math.sqrt(5));
let towers=[],ui={mode:"dim",view:"map",pow:false,at:null};
function style(l,all){return l.t===0||all?[C.lit,l.t===0?.95:.8,1]:l.t===1?[C.dark,.85,0]:[C.un,.62,0]}
function mapLayout(o){const kk=k0*Math.pow(cB.k,.62),px=p=>[p[0]*cB.k+cB.x,p[1]*cB.k+cB.y];
  L.forEach((l,i)=>{const q=l.t===3?PL[l.p]:S[l.s],[cx,cy]=px(q.p),sp=(l.t===3?1.35:1.55)*kk,r=sp*Math.sqrt(l.j+.3),th=l.j*GA+(l.s||l.p||0),x=cx+r*Math.cos(th),y=cy+r*Math.sin(th);
    if(l.t===3){const a=o.pow?(q.miss?.9:.72):0;set(i,x,y,q.miss?[.66,.95,.87]:C.pow,a,(q.miss?2:1.8)*kk,0);return}
    const [c,a,g]=style(l,o.all);set(i,x,y,c,a*(o.fade&&l.t?.0:o.fade?.9:1),(g?2.1:1.75)*kk,g)})}
function fit(n,max,w,h){let best={c:0};for(let p=3;p<120;p++){const c=Math.min(w/(n*(p+Math.max(2,p*.35))),h/Math.ceil(max/p),7);if(c>best.c)best={c,p}}return best}
function towerLayout(groups,o={}){const by=new Map(),tot=groups.map(()=>0);groups.forEach((g,gi)=>g.s.forEach(s=>by.set(s.i,gi)));const tw=R.w-(groups.length>3?(wide?66:50):0),top=wide?150:92,h=R.h-top-(wide?34:24),ls=groups.map(()=>[[],[],[]]);
  L.forEach((l,i)=>{if(l.t===3)return;const g=by.get(l.s);if(g!==undefined){ls[g][l.t].push(i);tot[g]++}});let {c,p}=fit(groups.length,Math.max(...tot),tw,h);if(c>2)c=Math.floor(c*dpr)/dpr;const step=tw/groups.length,y0=R.y+top+h;
  towers=groups.map((g,gi)=>({...g,x:R.x+step*gi+(step-p*c)/2,w:p*c,y0,h:Math.ceil(tot[gi]/p)*c}));const done=new Uint8Array(N);
  ls.forEach((T,gi)=>{let j=0;T.forEach(a=>a.forEach(i=>{const [col,al,gg]=style(L[i],false);set(i,towers[gi].x+(j%p+.5)*c,y0-(Math.floor(j/p)+.5)*c,col,al,c*(c<3.4?1.5:1.12),gg*(c<3.4?0:.75));done[i]=1;j++}))});
  L.forEach((l,i)=>{if(!done[i]){const o=i*F,x=X[o]||R.x;set(i,Math.max(R.x,x),H+30,l.t===3?C.pow:C.dark,0,1.5,0)}})}
const sum=(a,f)=>d3.sum(a,f),short=n=>{n=n.replace(/\([^)]*\)/g,"").replace(/^4-3 /,"").replace(/\b(Data Cent(er|re)s?|Campus|Hyperscale|Technology Park|Compute|AI)\b/g,"").replace(/^Project (?=\w+ Data)/,"").replace(/[,\s]+/g," ").trim();const m=wide?25:14;return n.length>m?n.slice(0,m-1).trim()+"…":n};
const G={sites:()=>S.slice(0,wide?Math.max(10,Math.min(20,Math.floor(R.w/36))):9).map(s=>({n:short(s.n),s:[s],one:s})),
  states:()=>d3.rollups(S,v=>v,s=>s.s).sort((a,b)=>sum(b[1],s=>s.mw)-sum(a[1],s=>s.mw)).slice(0,wide?14:8).map(([k,v])=>({n:ST.get(k)||k,s:v})),
  who:()=>[{n:"Google, Amazon, Meta, Microsoft, OpenAI",m:"Five tech firms",s:S.filter(s=>s.t)},{n:"Everyone else",s:S.filter(s=>!s.t)}],
  proof:()=>[["solid","Strong evidence","Strong"],["partly","Some evidence","Some"],["claim_only","Only a claim","Claim"],[null,"Not checked yet","Unchecked"]].map(([v,n,m])=>({n,m,s:S.filter(s=>(s.v||null)===v)})).filter(g=>g.s.length)};

/* ---- moving between scenes ---- */
let cur={},first=true;
function show(o,fast){if(moving)at(dur?Math.min(1,(performance.now()-t0)/dur):1,true);A.set(X);Object.assign(cA,cam);sqA=sq;mA=mp;litA=lit;$("#ov").innerHTML="";tip.style.display="none";
  const isMap=o.view==="map";let k=1,x=0,y=0;if(isMap&&o.at){const p=proj(o.at);if(p){k=o.k||6;x=R.x+R.w/2-p[0]*k;const card=$("#s"+Math.max(0,step)+" .card").offsetHeight;y=(wide?R.y+R.h/2:(104+Math.max(190,H-card-14))/2)-p[1]*k}}else if(!isMap){k=cam.k;x=cam.x;y=cam.y}Object.assign(cB,{k,x,y});
  stag=!(cur.view===o.view&&isMap&&(cur.at||o.at))&&!still.matches;towers=[];isMap?mapLayout(o):towerLayout(G[o.view]());upload();sqB=isMap?0:1;mB=isMap?1:0;litB=o.near?(o.all?o.near.mw:o.near.b):o.hudPow?M.plan:o.all?M.all:M.backed;
  cur=o;hudText();hum();if(first||fast||still.matches||document.hidden){first=false;dur=0;A.set(B);upload();at(1,true);moving=false;labels();paint(performance.now());return}dur=stag?2100:1100;t0=performance.now();moving=true}
function hudText(){const h=$("#hud");h.classList.toggle("p",!!cur.hudPow);h.classList.toggle("z",!!cur.at);h.lastChild.textContent=cur.hudT||(cur.near?(cur.all?"announced":"of new projects backed")+` within 50 miles of ${cur.near.n}`:cur.hudPow?"of new power plants planned":cur.all?"of data centers announced":"has evidence behind it")}
function hud(){$("#hud").firstChild.textContent=cur.near?gw(lit):n0(lit/1000)+" GW"}
function labels(){let h="";const T=(x,y,s,c="",a="middle",rot="")=>`<text x="${x}" y="${y}" class="${c}" text-anchor="${a}" ${rot}>${esc(s)}</text>`;
  if(cur.view==="map"){const at=(p,s,t,dx,dy)=>{const q=[p[0]*cam.k+cam.x,p[1]*cam.k+cam.y];if(q[0]+dx+Math.max(s.length,t.length)*7.6>W-34)dx=-Math.abs(dx);return `<path d="M${q[0]+dx*.35} ${q[1]+dy*.35}L${q[0]+dx} ${q[1]+dy}" stroke="#a3abbd"/>`+T(q[0]+dx,q[1]+dy+(dy<0?-20:15),s,"b",dx<0?"end":"start")+T(q[0]+dx,q[1]+dy+(dy<0?-5:30),t,"s",dx<0?"end":"start")};
    if(cur.rings)M.none.forEach(f=>{const p=center(f)&&proj(center(f));if(p)h+=`<circle cx="${p[0]*cam.k+cam.x}" cy="${p[1]*cam.k+cam.y}" r="${wide?9:6}" fill="none" stroke="#fff" stroke-width="1.6"/>`});
    if(cur.notes&&wide){const b=S.filter(s=>s.b).sort((a,c)=>c.b-a.b),pick=[b[0],b.find(s=>s.n.includes("Hyperion")),b.find(s=>s.s==="WY")].filter(Boolean),off=[[46,34],[-20,58],[-60,-44]];pick.forEach((s,i)=>h+=at(s.p,short(s.n.replace(/^Project Camellia.*/,"OpenAI Effingham")),gw(s.b)+" backed",...off[i]))}
    if(cur.all&&cur.notes0&&wide){S.slice(0,2).sort((a,b)=>a.p[0]-b.p[0]).forEach((s,i)=>h+=at(s.p,short(s.n),gw(s.mw)+" announced",...[[-46,-96],[30,-130]][i]))}
    if(cur.lab){const s=S.find(s=>s.n===cur.lab);if(s)h+=at(s.p,s.n,gw(s.mw)+" planned",...(wide?[46,-40]:[26,-26]))}
    if(cur.at&&cur.r){const c=d3.geoCircle().center(cur.at).radius(cur.r/69.05)(),q=d3.geoPath(proj)(c);if(q)h+=`<g transform="translate(${cam.x},${cam.y})scale(${cam.k})"><path d="${q}" fill="none" stroke="#f3f1ea" stroke-width="${1.4/cam.k}" stroke-dasharray="${5/cam.k} ${4/cam.k}"/></g>`}}
  else towers.forEach(t=>{const mw=sum(t.s,s=>s.mw),b=sum(t.s,s=>s.b),x=t.x+t.w/2,y=t.y0-t.h-8;h+=`<path d="M${t.x-3} ${t.y0+2}H${t.x+t.w+3}" stroke="#3a4664"/>`;
      if(towers.length<4){h+=T(x,y-22,wide?t.n:t.m||t.n,"b")+T(x,y-4,`${gw(mw)}, ${pct(b,mw)} backed`,"s")}
      else h+=T(x-3,y,`${t.n}`,"b","start",`transform="rotate(-58 ${x-3} ${y})"`)+(!wide?"":T(x+11,y,`${gw(mw)}${b?`, ${gw(b)} backed`:""}`,"s","start",`transform="rotate(-58 ${x+11} ${y})"`))});
  $("#ov").innerHTML=h}

/* ---- the story ---- */
const key=(...k)=>`<div class="key">${k.filter(x=>x!==UN||M.unchecked>0).map(([c,t,o])=>`<span class="${o?"off":""}"><i style="--c:${HEX[c]}"></i>${t}</span>`).join("")}</div>`,PRO=["lit","Backed"],DK=["dark","Checked, no proof found",1],UN=["un","Not checked yet",1];
const solar=M.fuel.solar+M.fuel.battery+(M.fuel.wind||0);
const BK="Backed means a signed power deal, a planned or approved grid connection, a financed lease, or construction seen on site. It does not mean built.",ABOUT="Some developers state computing power and others whole-site power, so totals are approximate.";
const day=s=>new Date(s+"T12:00").toLocaleDateString("en-US",{month:"long",day:"numeric",year:"numeric"}),yr=s=>+s.slice(0,4)+(+s.slice(5,7)-1)/12;
const HY=M.hyperion,hyp=S.find(s=>s.n==="Meta Hyperion"),bars=()=>{const a=yr(M.updated),z=Math.max(...HY.map(r=>yr(r.end)));return `<div class="bars">${HY.map((r,i)=>`<div class="${i?"":"a"}"><b>${r.end.slice(0,4)}</b>${esc(r.t)}<i style="width:${Math.round(100*(yr(r.end)-a)/(z-a))}%"></i></div>`).join("")}</div>`};
const steps=[
 {o:{view:"map",all:true},h:`<h1>Most of America's data center boom is still a promise</h1><p>Which AI campuses are real, what powers them, who can walk away, and who is still owed money?</p><p>Each light is ${U} megawatts of data centers that developers have announced but not opened yet.</p><p class="muted">Scroll to see how many stay on.</p>`},
 {o:{view:"map",all:true,notes0:true},h:`<h2>${gw(M.all)}, if all of it gets built</h2><p>That is ${pct(M.all,M.us_running)} as much as every power plant now running in the US, or the size of about ${n0(M.all/M.hoover)} Hoover Dams.</p><p class="small">A megawatt (MW) is a unit of electric power. A gigawatt (GW) is 1,000 megawatts, about the output of one large nuclear reactor.</p><p class="muted small">${ABOUT} Another ${n0(M.nomw)} projects do not say how big they are, so they have no light here.</p><p class="src">Data as of ${day(M.updated)}. <a href="about.html#count">How we count</a> · <a href="about.html#cite">Cite this</a></p>`},
 {o:{view:"map",notes:true},h:`<h2>Now keep only what has evidence behind it</h2><p>We checked every project that gives a size. Only ${gw(M.backed)} is backed.</p><p>${BK}</p><p>A dark light is not a fake project. It is a claim we could not back up.</p>${key(PRO,DK,UN)}`},
 {o:{view:"sites"},h:`<h2>The tallest towers are mostly dark</h2><p>Each tower is one project and each window is ${U} MW. Lit windows are backed.</p><p>The ten largest projects add up to ${gw(M.top10)}. Only ${pct(M.top10_backed,M.top10)} of that is backed.</p>${key(PRO,DK)}`},
 {o:{view:"who"},h:`<h2>The names you know are mostly lit</h2><p>Where Google, Amazon, Meta, Microsoft or OpenAI is the named developer, ${pct(M.tech_backed,M.tech)} of the announced size is backed. For everyone else it is ${pct(M.backed-M.tech_backed,M.all-M.tech)}.</p><p class="muted small">Some of the others are building for these same firms.</p>${key(PRO,DK,UN)}`},
 {o:{view:"map",pow:true,hudPow:true,fade:true,rings:true},h:`<h2>New power is coming, but not always to the same places</h2><p>Teal lights are the ${gw(M.plan)} of power plants on the federal planning list. ${pct(solar,M.plan)} of it is solar, wind or batteries, and ${pct(M.building,M.plan)} is under construction or built but not yet running.</p><p>White rings mark ${M.none.length} counties expecting more than 1 GW of data centers with no planned plant on that list. Pale lights are plants with a state approval that the list leaves out, about ${gw(M.miss_mw)}.</p>${key(["pow","Planned power plant",1],["miss","State-approved, not on the list",1],["lit","Backed data center"])}`},
 ...(HY&&hyp?[{o:{view:"map",at:hyp.xy,k:3.4,lab:hyp.n,near:{mw:hyp.mw,b:hyp.b},hudT:`backed at ${hyp.n}`},h:`<h2>The tenant can leave before the bills are paid</h2><p>At Hyperion in Louisiana, Meta could leave its lease around ${new Date(HY[0].end+"-15").toLocaleDateString("en-US",{month:"long",year:"numeric"})}. The contracts and debts tied to the campus run years longer.</p>${bars()}<p class="muted small">The lease date is our own calculation from a news report. Meta may owe a guarantee payment if it leaves. <a href="leases.html">Leases and debt at other campuses</a></p>`}]:[]),
 {o:null,h:`<h2>What is coming near you?</h2><label class="small muted" for="q">Type your county or city</label><input id="q" list="cl" placeholder="Loudoun, VA or Phoenix" autocomplete="off"><datalist id="cl"></datalist><div class="seg" id="views">${[["map","Map"],["sites","Largest"],["states","States"],["proof","Evidence"]].map(([k,t])=>`<button data-v="${k}">${t}</button>`).join("")}</div><div class="seg"><button id="bAll" aria-pressed="false">Show all announced</button><button id="bPow" aria-pressed="false">Add power plants</button></div><div id="out" aria-live="polite"></div>${key(PRO,DK,UN)}<div id="kp" hidden>${key(["pow","Planned power plant",1],["miss","State-approved plant, not on the federal list",1])}</div>`}];
$("#steps").innerHTML=steps.map((s,i)=>`<section class="step${s.o&&s.o.at?" pan":""}" id="s${i}"><div class="card">${s.h}</div></section>`).join("");
$("#dots").innerHTML=steps.map((s,i)=>`<a href="#s${i}" aria-label="Part ${i+1} of ${steps.length}"></a>`).join("");
$("#cl").innerHTML=[...new Set([...D.counties.map(c=>`${c[1]}, ${c[2]}`),...D.cities.map(c=>`${c[0]}, ${c[1]}`)])].map(v=>`<option value="${esc(v)}">`).join("");
const LAST=steps.length-1;let step=-1;
function go(i,fast){if(i===step)return;step=i;document.querySelectorAll("#dots a").forEach((a,j)=>j===i?a.setAttribute("aria-current","true"):a.removeAttribute("aria-current"));cv.style.cursor="";show(i===LAST?exp():steps[i].o,fast)}
const exp=()=>({view:ui.view,all:ui.view==="map"&&ui.all,pow:ui.view==="map"&&ui.pow,at:ui.view==="map"?ui.at:null,k:ui.k,r:ui.r,near:ui.view==="map"&&ui.at?ui.near:null});
const els=[...document.querySelectorAll(".step")];let tick=false;
const cards=els.map(e=>e.querySelector(".card"));
// on a phone the card is at the foot of its section, so the scene follows the card, not the section
function where(){tick=false;const m=innerHeight*(wide?.55:.68);let b=0;(wide?els:cards).forEach((e,i)=>{const r=e.getBoundingClientRect();if(r.top<m||!wide&&r.bottom<=innerHeight)b=i});go(b)}
const toCard=i=>cards[i]?.scrollIntoView({block:wide?"center":"end"});
function byHash(){const h=location.hash,m=h.match(/^#near(?:-(\d{5}))?$/);if(/^#s\d$/.test(h))toCard(+h[2]);else if(m){toCard(LAST);where();const c=D.counties.find(c=>c[0]===m[1]);if(c)near(c)}else return false;return true}
addEventListener("hashchange",byHash);$("#dots").onclick=e=>{const a=e.target.closest("a");if(a){e.preventDefault();toCard([...$("#dots").children].indexOf(a))}};
addEventListener("scroll",()=>{if(!tick){tick=true;requestAnimationFrame(where)}},{passive:true});

/* ---- your turn ---- */
const mi=(a,b)=>d3.geoDistance(a,b)*3959,CO=new Map(D.counties.map(c=>[c[0],c])),find=makeFind(D.counties.map(c=>({f:c[0],n:c[1],s:c[2]})),D.cities),exact=new Set([...document.querySelectorAll("#cl option")].map(o=>o.value.toLowerCase())),cname=c=>`${c[1]}, ${c[2]}`;
const intro=()=>`<p class="muted" style="margin:0">${ui.view!=="map"?(wide?"Point at a tower to see its numbers.":"Tap a tower to see its numbers."):wide?"Point at a light, or select it, to see the project.":"Tap a light to see the project."}</p>`;
function say(h){$("#out").innerHTML=h}
const camp=(e,w)=>e.length?`<p>${w} ${e.map(x=>`<a href="${x[1]}">${esc(x[0])}</a>`).join(", ")}.</p>`:"";
function here(c){const run=c[4].filter(x=>x[2]>0),not=c[4].filter(x=>!x[2]);return camp(run,"Already running here:")+camp(not,"Being built here:")+(c[3]?`<p class="small">${c[3]} data center campus${c[3]>1?"es are":" is"} already operating in the county. ${c[3]>1?"They are":"It is"} not in the total above.</p>`:"")}
function reset(){Object.assign(ui,{at:null,r:null,near:null,k:null,pow:ui.auto?false:ui.pow,auto:false});history.replaceState(null,"",location.pathname+location.search);sync();show(exp())}
function near(c,city){const p=center(c[0]);if(!p||!proj(p)){reset();say(`<p style="margin:0">We cannot place ${esc(c[1])}, ${c[2]} on this map. Try the <a href="nation.html#${c[0]}">county page</a>.</p>`);return}const a=S.filter(s=>s.f===c[0]||mi(s.xy,p)<=50),mw=sum(a,s=>s.mw),b=sum(a,s=>s.b),pp=PL.filter(q=>(q.c||(q.miss&&q.f))===c[0]||mi(q.xy,p)<=50),pw=sum(pp,q=>q.mw);
  const ck=a.filter(s=>s.k).length;history.replaceState(null,"","#near-"+c[0]);Object.assign(ui,{view:"map",at:p,k:wide?6:5,r:50,auto:ui.auto||!ui.pow,pow:true,near:{mw,b,n:c[1]+", "+c[2]}});sync();const top=a.slice(0,3).map(s=>`<li><button class="lk" data-s="${s.i}">${esc(s.n)}</button>, ${gw(s.mw)}</li>`).join("");
  const pre=city?`<p class="small muted" style="margin:0 0 8px">${esc(city)} is in ${esc(cname(c))}.</p>`:"";say(pre+(a.length?`<p style="margin:0">In ${esc(cname(c))} and within 50 miles of its center, developers have announced <strong>${gw(mw)}</strong> across ${a.length} project${a.length>1?"s":""}. ${!ck?"We have not checked any of them yet.":b?`We checked ${ck===a.length?(ck>1?"all of them":"it"):ck+" of them"} and found backing for <strong class="n">${gw(b)}</strong>.`:`We checked ${ck===a.length?(ck>1?"all of them":"it"):ck+" of them"} and found no backing we could put a size on.`} ${pw?`<strong class="p">${gw(pw)}</strong> of new power plants are planned or approved in the same area.`:"No new power plants are planned in the same area."}</p>${here(c)}<p class="small muted">Largest announced:</p><ul style="margin-top:0">${top}</ul><p class="small"><a href="nation.html#${c[0]}">Everything we have on ${esc(c[1])}, ${c[2]}</a></p>`:`<p style="margin:0">We know of no announced data centers with a stated size in ${esc(cname(c))} or within 50 miles of its center. ${pw?`<strong class="p">${gw(pw)}</strong> of new power plants are planned or approved there.`:""}</p>${here(c)}<p class="small"><a href="nation.html#${c[0]}">See the county page</a></p>`));show(exp())}
function site(s){say(`<p style="margin:0"><strong>${esc(s.n)}</strong><br><span class="muted">${esc([s.o,[s.c,s.s].filter(Boolean).join(", "),s.st?"being built":"planned"].filter(Boolean).join(" · "))}</span></p><p><strong>${gw(s.mw)}</strong> announced${s.k?s.b?`, <strong class="n">${gw(s.b)}</strong> backed`:s.q?", with real progress but no public size for it":", none backed":", not checked yet"}.</p>${s.why?`<p>${esc(s.why)}</p>`:""}<p class="small"><a href="nation.html#${s.f}">Sources and the rest of this county</a></p>`)}
function sync(){document.querySelectorAll("#views button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.v===ui.view));$("#bAll").setAttribute("aria-pressed",!!ui.all);$("#bPow").setAttribute("aria-pressed",!!ui.pow);const m=ui.view==="map";$("#kp").hidden=!(m&&ui.pow);$("#bAll").disabled=$("#bPow").disabled=!m;$("#bAll").style.opacity=$("#bPow").style.opacity=m?1:.4}
$("#views").onclick=e=>{const b=e.target.closest("button");if(!b)return;ui.view=b.dataset.v;q.value="";reset();say(intro())};
$("#bAll").onclick=()=>{ui.all=!ui.all;sync();show(exp())};$("#bPow").onclick=()=>{ui.pow=!ui.pow;ui.auto=false;sync();show(exp())};
const q=$("#q");let asked="";
function ask(force){const v=q.value.trim();if(v===asked&&!force)return;asked=v;if(!v){reset();say(intro());return}
  const r=find(v),sum=f=>d3.sum(S,s=>s.f===f?s.mw:0);if(r.hits.length===1){const h=r.hits[0];return near(CO.get(h.f),h.city)}
  reset();if(!r.hits.length){say(`<p style="margin:0">No county or large city matches "${esc(v)}". ${NOPE}</p>`);return}
  const L=r.how==="state"?r.hits.slice(0,r.first).concat(d3.sort(r.hits.slice(r.first),h=>-sum(h.f))):r.hits;
  say(`<p style="margin:0">${r.how==="state"?`${esc(ST.get(r.state))} has ${r.hits.length-r.first} counties. ${L.length>8?"These have the most announced:":""}`:`${L.length} counties match "${esc(v)}". Pick one:`}</p>${L.slice(0,8).map(h=>`<button class="pick" data-f="${h.f}" data-c="${esc(h.city||"")}">${esc(cname(CO.get(h.f)))}${h.city?` (${esc(h.city)})`:""}</button>`).join("")}`)}
q.addEventListener("input",()=>{const v=q.value.trim().toLowerCase();if(!v||exact.has(v))ask()});q.addEventListener("change",()=>ask());q.addEventListener("keydown",e=>{if(e.key==="Enter")ask(true)});
$("#out").onclick=e=>{const b=e.target.closest("[data-s]"),f=e.target.closest("[data-f]");if(b)site(S[+b.dataset.s]);else if(f)near(CO.get(f.dataset.f),f.dataset.c)};
const tip=$("#tip");
function hit(x,y){if(moving)return null;if(cur.view!=="map"){const t=towers.find(t=>x>=t.x-4&&x<=t.x+t.w+4&&y<=t.y0+4&&y>=t.y0-t.h-6);return t?t.one?{s:t.one}:{t}:null}
  let b=null,d=cur.pow?90:220;for(let i=0;i<N;i++){const o=i*F;if(X[o+5]<.05)continue;const e=(X[o]-x)**2+(X[o+1]-y)**2;if(e<d){d=e;b=i}}return b===null?null:L[b].t===3?{p:PL[L[b].p]}:{s:S[L[b].s]}}
const txt=h=>h.s?`<b>${esc(h.s.n)}</b>${gw(h.s.mw)} announced, ${h.s.k?h.s.b?gw(h.s.b)+" backed":h.s.q?"backed size not public":"none backed":"not checked yet"}`:h.p?`<b>${esc(h.p.n)}</b>${gw(h.p.mw)} ${esc(h.p.f==="battery"?"batteries":h.p.miss?h.p.u:h.p.f)}, ${h.p.miss?"state-approved, not on the federal list":"planned power plant"}`:`<b>${esc(h.t.n)}</b>${gw(sum(h.t.s,s=>s.mw))} announced, ${gw(sum(h.t.s,s=>s.b))} backed, ${h.t.s.length} projects`;
$(".story").addEventListener("pointermove",e=>{if(e.pointerType==="touch"||e.target.closest(".card")){tip.style.display="none";return}const h=hit(e.clientX,e.clientY-$("#stage").getBoundingClientRect().top);$(".story").style.cursor=h&&step===LAST&&h.s?"pointer":"";if(!h){tip.style.display="none";return}tip.innerHTML=txt(h);tip.style.display="block";const r=tip.getBoundingClientRect();tip.style.left=Math.max(8,Math.min(e.clientX+16,innerWidth-r.width-10))+"px";tip.style.top=Math.max(8,Math.min(e.clientY+16,innerHeight-r.height-10))+"px"});
$(".story").addEventListener("pointerleave",()=>tip.style.display="none");
$(".story").addEventListener("click",e=>{if(step!==LAST||e.target.closest(".card"))return;const h=hit(e.clientX,e.clientY-$("#stage").getBoundingClientRect().top);if(!h)return;if(h.s)site(h.s);else say(`<p style="margin:0">${txt(h).replace("</b>","</b><br>")}</p>`)});

/* ---- mains hum: its loudness follows the gigawatts that are lit. Off until asked for. ---- */
let ac,gain;function hum(){if(ac)gain.gain.setTargetAtTime(sOn?.02+.16*(cur.hudPow?.5:litB/M.all):0,ac.currentTime,.6)}let sOn=false;
$("#snd").onclick=()=>{sOn=!sOn;if(!ac&&sOn){ac=new(window.AudioContext||window.webkitAudioContext)();gain=ac.createGain();gain.gain.value=0;gain.connect(ac.destination);[[60,.5],[120,.35],[180,.12],[240,.06]].forEach(([f,g])=>{const o=ac.createOscillator(),a=ac.createGain();o.frequency.value=f;a.gain.value=g;o.connect(a).connect(gain);o.start()})}if(ac)ac.resume();hum();$("#snd").setAttribute("aria-pressed",sOn);$("#snd").textContent=sOn?"Sound on":"Sound off"};
document.addEventListener("visibilitychange",()=>{if(ac)document.hidden?ac.suspend():ac.resume()});

/* ---- the same figures in words ---- */
const DOC=`<p>One light is ${U} MW of planned size, rounded so that each group adds up to its real total. Lights sit around each project's location, which is often approximate.</p><p>${BK} We checked every project that gives a size. Small projects leave fewer public records, so some may be further along than they look here. ${ABOUT}</p><p>Data center sizes come mostly from <a href="https://www.compute-atlas.com/">Compute Atlas</a> (CC BY 4.0), and each checked figure has its source on the <a href="nation.html">Counties</a> page. We added the projects announced since November ourselves. Power plants come from the US Energy Information Administration's list for November 2026, using summer output. A gigawatt of solar or batteries supplies much less energy over a year than a gigawatt that runs all day, so the two totals should not be set against each other directly. The sound is a mains hum that gets quieter as lights go out.</p>`;
$("#how").innerHTML=DOC;$("#tab").innerHTML=`<thead><tr><th>Largest projects</th><th>State</th><th class="n">Announced</th><th class="n">Backed</th><th>What we found</th></tr></thead><tbody>${S.slice(0,20).map(s=>`<tr><td>${esc(s.n)}</td><td>${s.s}</td><td class="n">${gw(s.mw)}</td><td class="n">${s.b?gw(s.b):s.q?"size not public":"none"}</td><td>${esc(s.why)}</td></tr>`).join("")}</tbody>`;
size();sync();say(intro());if(!byHash())go(0,true);where();requestAnimationFrame(frame);
let rs;addEventListener("resize",()=>{clearTimeout(rs);rs=setTimeout(()=>{if($("#stage").clientWidth===W&&Math.abs($("#stage").clientHeight-H)<90)return;size();show(cur,true)},160)});
window.__ready=true;window.__l={go,show,S,PL,L,near,find,M,hit,get step(){return step},get cur(){return cur},end(){if(moving){at(1,true);moving=false;labels();paint(performance.now())}}};
