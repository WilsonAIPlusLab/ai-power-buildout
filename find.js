// One county search for the lights map and the county map. It takes a county, a city or a state, with or without a comma.
const ST="AL Alabama|AK Alaska|AZ Arizona|AR Arkansas|CA California|CO Colorado|CT Connecticut|DE Delaware|DC District of Columbia|FL Florida|GA Georgia|HI Hawaii|ID Idaho|IL Illinois|IN Indiana|IA Iowa|KS Kansas|KY Kentucky|LA Louisiana|ME Maine|MD Maryland|MA Massachusetts|MI Michigan|MN Minnesota|MS Mississippi|MO Missouri|MT Montana|NE Nebraska|NV Nevada|NH New Hampshire|NJ New Jersey|NM New Mexico|NY New York|NC North Carolina|ND North Dakota|OH Ohio|OK Oklahoma|OR Oregon|PA Pennsylvania|RI Rhode Island|SC South Carolina|SD South Dakota|TN Tennessee|TX Texas|UT Utah|VT Vermont|VA Virginia|WA Washington|WV West Virginia|WI Wisconsin|WY Wyoming".split("|").map(s=>[s.slice(0,2),s.slice(3)]);
export const STATE=new Map(ST);
const plain=s=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[.'’]/g,"").replace(/-/g," ").replace(/\s+/g," ").trim();
const SUF=/ (county|parish|borough|census area|municipality)$/,bare=s=>plain(s).replace(/^saint /,"st ").replace(/^ft /,"fort ").replace(SUF,"");
const abbr=new Map(ST.flatMap(([a,n])=>[[a.toLowerCase(),a],[plain(n),a]])),longest=[...abbr.keys()].sort((a,b)=>b.length-a.length);
// counties: [{f,n,s}], cities: [[city,state,[f],big]]. Returns {hits:[{f,city}], state, how}: how is "place", "state" or "none".
export function makeFind(counties,cities){
  const C=counties.map(c=>({f:c.f,n:bare(c.n),s:c.s})),T=cities.map(([n,s,f,big])=>({n:bare(n),name:n,s,f,big})),known=new Set(counties.map(c=>c.f));
  const get=(n,s)=>{const isCounty=SUF.test(n);if(!s&&/ parish$/.test(n))s="LA";n=bare(n);if(!n)return[];const ok=x=>!s||x.s===s;
    const a=C.filter(x=>x.n===n&&ok(x)).map(x=>({f:x.f})),big=isCounty?[]:T.filter(t=>t.big&&t.n===n&&ok(t)),t=big.length||a.length||isCounty?big:T.filter(t=>t.n===n&&ok(t)),out=[],seen=new Set();
    for(const x of t)for(const f of x.f)if(!seen.has(f)&&known.has(f)){seen.add(f);out.push({f,city:x.name})}
    for(const x of a)if(!seen.has(x.f)){seen.add(x.f);out.push(x)}else delete out.find(o=>o.f===x.f).city;
    return out};
  return v=>{const raw=plain(v.replace(/,/g," , "));if(!raw.replace(/,/g,"").trim())return{hits:[],how:"none"};
    let [n,s]=raw.split(",").map(x=>x.trim()),st=s?abbr.get(s):null,hits=[];
    if(s!==undefined&&s&&!st)st=[...abbr].find(([k])=>s.length>2&&k.startsWith(s))?.[1];
    if(st)hits=get(n,st);
    else{const whole=abbr.get(n);if(whole&&n.length>2){const big=T.filter(t=>t.big&&t.n===n).flatMap(t=>t.f.map(f=>({f,city:t.name})));return{hits:[...big,...C.filter(x=>x.s===whole&&!big.some(b=>b.f===x.f)).map(x=>({f:x.f}))],state:whole,how:"state",first:big.length}}
      if(whole)return{hits:C.filter(x=>x.s===whole).map(x=>({f:x.f})),state:whole,how:"state",first:0};
      const end=longest.find(k=>n.endsWith(" "+k));if(end){st=abbr.get(end);hits=get(n.slice(0,-end.length-1),st)}
      if(!hits.length){const h=get(n);if(h.length){hits=h;st=null}}}
    if(!hits.length){const b=bare(st&&!s?n.slice(0,n.lastIndexOf(" ")):n);if(b.length>2)hits=C.filter(x=>x.n.startsWith(b)&&(!st||x.s===st)).map(x=>({f:x.f}))}
    return{hits,how:hits.length?"place":"none",state:st}}}
export const NOPE="Try a county or city with its state, such as Loudoun, VA or Phoenix, AZ. If you do not know your county, type the nearest large city.";
