const SYMBOLS = {"Sonce":"☉","Luna":"☽","Merkur":"☿","Venera":"♀","Mars":"♂","Jupiter":"♃","Saturn":"♄","Uran":"♅","Neptun":"♆","Pluton":"♇","Ascendent":"AC"};
const COLORS = ["#d9b66d","#8acbd0","#d9a1a1","#b6a5dc","#a9c88c","#d7b58d","#88a9d2"];
const ASPECTS = [{name:"Konjunkcija",angle:0,orb:8},{name:"Sekstil",angle:60,orb:5},{name:"Kvadrat",angle:90,orb:7},{name:"Trigon",angle:120,orb:7},{name:"Opozicija",angle:180,orb:8}];
const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function polar(cx,cy,radius,angle){const a=angle*Math.PI/180;return{x:cx+radius*Math.cos(a),y:cy+radius*Math.sin(a)}}
function annularPath(cx,cy,outer,inner,start,end){
 const a=polar(cx,cy,outer,start),b=polar(cx,cy,outer,end),c=polar(cx,cy,inner,end),d=polar(cx,cy,inner,start);
 const large=Math.abs(end-start)>180?1:0, sweep=end<start?0:1, reverse=sweep?0:1;
 return `M ${a.x} ${a.y} A ${outer} ${outer} 0 ${large} ${sweep} ${b.x} ${b.y} L ${c.x} ${c.y} A ${inner} ${inner} 0 ${large} ${reverse} ${d.x} ${d.y} Z`;
}
function angleDifference(a,b){return Math.abs(((a-b+540)%360)-180)}
function getAspects(positions){
 const bodies=positions.filter(p=>p.body!=="Ascendent");
 const found=[];
 for(let i=0;i<bodies.length;i++)for(let j=i+1;j<bodies.length;j++){
  const a=bodies[i],b=bodies[j],separation=angleDifference(a.eclipticLongitude,b.eclipticLongitude);
  const aspect=ASPECTS.map(x=>({...x,distance:Math.abs(separation-x.angle)})).filter(x=>x.distance<=x.orb).sort((x,y)=>x.distance-y.distance)[0];
  if(aspect)found.push({a,b,...aspect,separation});
 }
 return found;
}
export function renderNatalWheel(chart,mount){
 if(!chart?.houses?.length||chart.houses.length!==13){mount.innerHTML='<p class="empty">Za prikaz kolesa potrebujemo vseh 13 izračunanih hiš.</p>';return}
 const cx=400,cy=400,outer=365,zodiacInner=292,houseInner=218;
 let angle=-90;
 const sectors=[],cusps=[];
 const houseStarts=[];
 chart.houses.forEach((house,index)=>{
  const span=house.width;
  const start=angle,end=angle-span,mid=(start+end)/2;
  houseStarts.push(start);
  const zodiacPos=polar(cx,cy,326,mid),housePos=polar(cx,cy,253,mid);
  const color=COLORS[index%COLORS.length];
  let rotation=mid+90;if(rotation>90&&rotation<270)rotation+=180;
  sectors.push(`
   <path d="${annularPath(cx,cy,outer,zodiacInner,start,end)}" fill="${color}" fill-opacity=".14" stroke="#9eb2c5" stroke-opacity=".45" stroke-width="1"/>
   <path d="M ${polar(cx,cy,zodiacInner,start).x} ${polar(cx,cy,zodiacInner,start).y} L ${polar(cx,cy,houseInner,start).x} ${polar(cx,cy,houseInner,start).y}" stroke="#9eb2c5" stroke-opacity=".48"/>
   <text x="${zodiacPos.x}" y="${zodiacPos.y}" fill="#f6e9cc" font-size="14" text-anchor="middle" dominant-baseline="middle" transform="rotate(${rotation} ${zodiacPos.x} ${zodiacPos.y})">${esc(house.name)}</text>
   <text x="${housePos.x}" y="${housePos.y}" fill="#d9b66d" font-size="18" font-family="Georgia,serif" font-weight="bold" text-anchor="middle" dominant-baseline="middle">${index+1}</text>`);
  const cuspAngle=polar(cx,cy,278,start), boundary=chart.positions.find(p=>p.body==="Ascendent")?.eclipticLongitude;
  const cuspDeg=house.cuspLongitude===undefined?"":"0°";
  cusps.push(`<text x="${cuspAngle.x}" y="${cuspAngle.y}" fill="#b8c9d8" font-size="9" text-anchor="middle" dominant-baseline="middle"><title>Začetek ozvezdja · ekliptična meja ${Number(house.cuspLongitude??0).toFixed(3)}°</title>${esc(cuspDeg)}</text>`);
  angle=end;
 });
 const positionByBody=new Map(chart.positions.map(p=>[p.body,p]));
 const pointFor=(p)=>{
  const houseIndex=chart.houses.findIndex(h=>h.planets.some(x=>x.body===p.body));
  if(houseIndex<0)return null;
  const house=chart.houses[houseIndex],start=houseStarts[houseIndex],within=Math.max(0,Math.min(house.width,p.within));
  const a=start-house.width*(within/house.width);
  return {angle:a,point:polar(cx,cy,156,a),houseIndex};
 };
 const pointMap=new Map();
 chart.houses.forEach((house,houseIndex)=>house.planets.forEach(p=>{const q=pointFor(p);if(q)pointMap.set(p.body,{...q,planet:p})}));
 const aspects=getAspects(chart.positions);
 const aspectLines=aspects.map(a=>{
  const p1=pointMap.get(a.a.body),p2=pointMap.get(a.b.body);if(!p1||!p2)return"";
  return `<line x1="${p1.point.x}" y1="${p1.point.y}" x2="${p2.point.x}" y2="${p2.point.y}" stroke="${a.angle===0||a.angle===180?"#d9a1a1":"#8acbd0"}" stroke-opacity=".55" stroke-width="1.3" stroke-dasharray="${a.angle===60||a.angle===120?"none":"4 3"}"><title>${esc(a.a.body+" – "+a.b.body+" · "+a.name+" · orb "+a.distance.toFixed(2)+"°")}</title></line>`;
 }).join("");
 const bodyItems=[];
 chart.positions.forEach(p=>{
  const q=pointMap.get(p.body);if(!q)return;
  const symbol=SYMBOLS[p.body]||p.body.slice(0,2),retro=p.retrograde?"℞":"";
  const houseMember=chart.houses.find(h=>h.planets.some(x=>x.body===p.body))?.planets.find(x=>x.body===p.body);\n  const degree=houseMember?.within??0;
  bodyItems.push(`<g class="wheel-body" data-body="${esc(p.body)}" tabindex="0" role="button" aria-label="${esc(p.body+" "+p.constellation+" "+degree.toFixed(2)+" stopinj"+(p.retrograde?", retrogradno":""))}">
   <title>${esc(p.body+" · "+p.constellation+" · "+degree.toFixed(2)+"°"+(p.retrograde?" · retrogradno":""))}</title>
   <circle cx="${q.point.x}" cy="${q.point.y}" r="17" fill="#0b2035" stroke="${p.retrograde?"#d9a1a1":"#d9b66d"}" stroke-width="1.5"/>
   <text x="${q.point.x}" y="${q.point.y+1}" fill="#fff6e5" font-size="${symbol==="AC"?10:19}" font-family="Georgia,serif" font-weight="bold" text-anchor="middle" dominant-baseline="middle">${symbol}</text>
   ${retro? `<text x="${q.point.x+13}" y="${q.point.y-13}" fill="#f0a7a7" font-size="11" font-weight="bold">℞</text>`:""}
   <text x="${q.point.x}" y="${q.point.y+29}" fill="#d8e1e9" font-size="9" text-anchor="middle">${degree.toFixed(1)}°</text>
  </g>`);
 });
 const asc=positionByBody.get("Ascendent"),sun=positionByBody.get("Sonce"),moon=positionByBody.get("Luna");
 const legend=chart.positions.map(p=>{
  const houseIndex=chart.houses.findIndex(h=>h.planets.some(x=>x.body===p.body)),house=houseIndex>=0?houseIndex+1:"—";
  const within=chart.houses[houseIndex]?.planets.find(x=>x.body===p.body)?.within;
  return `<button type="button" class="wheel-planet" data-body="${esc(p.body)}"><span class="wheel-symbol">${SYMBOLS[p.body]||"•"}</span><span><strong>${esc(p.body)} ${p.retrograde?"℞":""}</strong><small>${esc(p.constellation)} · ${house}. hiša</small></span><span class="wheel-degree">${p.eclipticLongitude.toFixed(1)}°</span></button>`;
 }).join("");
 const aspectList=aspects.map(a=>`<li><strong>${esc(a.a.body)} – ${esc(a.b.body)}</strong> · ${a.name} <small>orb ${a.distance.toFixed(1)}°</small></li>`).join("");
 mount.innerHTML=`
  <div class="wheel-toolbar"><span class="wheel-note">Smer prikaza: nasprotno smeri urinega kazalca</span><button type="button" class="secondary" id="printNatalChart">Natisni / shrani PDF</button></div>
  <div class="wheel-layout">
   <div class="wheel-svg-wrap"><svg class="natal-wheel" viewBox="0 0 800 800" role="img" aria-label="Natalno kolo BLINKITA 13, 13 ozvezdij in 13 hiš, prikazano v nasprotni smeri urinega kazalca">
    <circle cx="400" cy="400" r="378" fill="#07182a" stroke="#8c754a" stroke-width="1.5"/>
    ${sectors.join("")}${cusps.join("")}
    <circle cx="400" cy="400" r="218" fill="none" stroke="#9eb2c5" stroke-opacity=".6"/>
    <circle cx="400" cy="400" r="142" fill="#0a2035" stroke="#9b8252" stroke-width="1.4"/>
    ${aspectLines}${bodyItems.join("")}
    <text x="400" y="365" fill="#d9b66d" font-size="12" letter-spacing="3" text-anchor="middle">BLINKITA 13</text>
    <text x="400" y="400" fill="#fff6e5" font-size="22" font-family="Georgia,serif" text-anchor="middle">${esc(asc?.constellation||"Rojstni zemljevid")}</text>
    <text x="400" y="428" fill="#aebed0" font-size="12" text-anchor="middle">ASCENDENT</text>
    <text x="400" y="452" fill="#aebed0" font-size="11" text-anchor="middle">13 ozvezdij · 13 hiš</text>
   </svg></div>
   <aside class="wheel-side"><div class="eyebrow">TVOJ NEBESNI PODPIS</div><h3>Planetarni položaji</h3>
    <p class="wheel-help">Klikni planet na kolesu ali seznamu za podrobnosti. ℞ označuje retrogradno gibanje.</p>
    <div class="wheel-legend">${legend}</div>
    <div class="wheel-detail" id="wheelDetail" aria-live="polite">${esc("Sonce v "+(sun?.constellation||"—")+" · Luna v "+(moon?.constellation||"—"))}<br>${esc("Ascendent v "+(asc?.constellation||"—"))}</div>
    <div class="wheel-aspects"><h4>Aspekti med planeti</h4><ul>${aspectList||"<li>V tem zemljevidu ni aspektov znotraj izbranih orbov.</li>"}</ul></div>
   </aside>
  </div>`;
 const detailPanel=mount.querySelector("#wheelDetail");
 const select=body=>{
  const p=positionByBody.get(body);if(!p)return;
  const houseIndex=chart.houses.findIndex(h=>h.planets.some(x=>x.body===body));
  const house=houseIndex>=0?chart.houses[houseIndex]:null;
  const member=house?.planets.find(x=>x.body===body);
  detailPanel.innerHTML=`<strong>${esc(p.body)} ${p.retrograde?"℞":""}</strong><br>Ozvezdje: ${esc(p.constellation)}<br>Stopinja v ozvezdju: ${(member?.within??0).toFixed(3)}°<br>Ekliptična dolžina: ${p.eclipticLongitude.toFixed(3)}°<br>Natalna hiša: ${house?houseIndex+1:"—"}<br>${p.dailyMotionDeg===null?"": "Dnevno gibanje: "+p.dailyMotionDeg.toFixed(4)+"°"+(p.retrograde?" · retrogradno":" · direktno")}`;
  mount.querySelectorAll(".wheel-planet").forEach(b=>b.classList.toggle("active",b.dataset.body===body));
 };
 mount.querySelectorAll("[data-body]").forEach(el=>{el.addEventListener("click",()=>select(el.dataset.body));if(el.tagName.toLowerCase()==="g")el.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();select(el.dataset.body)}})});
 mount.querySelector("#printNatalChart").addEventListener("click",()=>window.print());
}
