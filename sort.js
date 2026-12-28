// Click a column title to sort the table by it. Works on every table with six rows or more.
const U={k:1e3,thousand:1e3,m:1e6,million:1e6,b:1e9,billion:1e9,t:1e12,trillion:1e12,mw:1,gw:1e3};
function val(c){const s=(c.dataset.v||(c.firstChild&&c.firstChild.nodeType===3&&c.firstChild.textContent.trim()?c.firstChild.textContent:c.textContent)).trim();if(!s||/^[–—-]$|^not |^unknown/i.test(s))return null;
  if(/^(19|20)\d\d(-\d\d){0,2}$/.test(s))return Date.parse(s.length===4?s+"-12-31":s);      // a bare year sorts after the dated days in it
  if(/^\$?[\d,.]+/.test(s)&&!/^\d{1,2} [A-Z]|^\d{4}-/.test(s)){const m=s.match(/^\$?([\d,.]+)\s*([a-z]*)/i);return parseFloat(m[1].replace(/,/g,""))*(U[m[2].toLowerCase()]||1)}
  const y=/\b(19|20)\d\d\b/.test(s)&&Date.parse(/^\d{4}-\d\d$/.test(s)?s+"-01":/^[A-Z][a-z]+ \d{4}$/.test(s)?"1 "+s:s);return y||s.toLowerCase()}
function sort(th){const t=th.closest("table"),i=th.cellIndex,b=t.tBodies[0],up=th.getAttribute("aria-sort")?th.getAttribute("aria-sort")!=="ascending":!th.classList.contains("n");
  const R=[...b.rows].map((r,j)=>[val(r.cells[i]),j,r]),d=up?1:-1;R.sort((x,y)=>x[0]===null||y[0]===null?(x[0]===null)-(y[0]===null)||x[1]-y[1]:(typeof x[0]===typeof y[0]?x[0]<y[0]?-d:x[0]>y[0]?d:0:typeof x[0]==="number"?-1:1)||x[1]-y[1]);
  th.parentNode.querySelectorAll("th").forEach(h=>h.removeAttribute("aria-sort"));th.setAttribute("aria-sort",up?"ascending":"descending");b.append(...R.map(r=>r[2]))}
function ready(){document.querySelectorAll("table").forEach(t=>{const h=t.tHead&&t.tHead.rows[0],b=t.tBodies[0];if(!h||t.dataset.sortable||!b||b.rows.length<6||t.hasAttribute("data-nosort")||[...b.rows].some(r=>r.cells.length!==h.cells.length||[...r.cells].some(c=>c.colSpan>1||c.rowSpan>1)))return;t.dataset.sortable=1;
  for(const th of h.cells)if(th.textContent.trim()&&!th.querySelector("button")){const k=document.createElement("button");k.type="button";k.className="sortb";k.title="Sort by this column";k.append(...th.childNodes);th.append(k);k.onclick=()=>sort(th)}})}
let w;new MutationObserver(()=>{clearTimeout(w);w=setTimeout(ready,150)}).observe(document.documentElement,{childList:true,subtree:true});ready();
