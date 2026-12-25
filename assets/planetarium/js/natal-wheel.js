import { planetThemes, pointMeanings, bodyInterpretations, retrogradeInterpretations, zodiacMeanings, houseMeanings } from "./natal-interpretations.js";
import { iauConstellationLabel } from "./natal-iau.js";
import { classifyDailyMotion } from "./natal-core.js";
import { NATAL_ASPECTS, NATAL_ASPECT_MEANINGS, findNearestNatalAspect } from "./natal-aspect-data.js";
const SYMBOLS = {"Sonce":"☉","Luna":"☽","Merkur":"☿","Venera":"♀","Mars":"♂","Jupiter":"♃","Saturn":"♄","Uran":"♅","Neptun":"♆","Pluton":"♇","Ascendent":"AC","Descendent":"DC","Sredina neba":"MC","Dno neba":"IC","Severni lunin vozel":"☊","Juzni lunin vozel":"☋","Kiron":"⚷"};
const ANGLE_BODIES = new Set(["Ascendent","Descendent","Sredina neba","Dno neba"]);
const COLORS = ["#d9b66d","#8acbd0","#d9a1a1","#b6a5dc","#a9c88c","#d7b58d","#88a9d2"];
const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
export function formatDailyMotion(value, motionState = classifyDailyMotion(value)) {
 if (!Number.isFinite(value)) return "—";
 return (motionState === "stationary" ? 0 : value).toFixed(4) + "°";
}
function polar(cx,cy,radius,angle){const a=angle*Math.PI/180;return{x:cx+radius*Math.cos(a),y:cy+radius*Math.sin(a)}}
function annularPath(cx,cy,outer,inner,start,end){
 const a=polar(cx,cy,outer,start),b=polar(cx,cy,outer,end),c=polar(cx,cy,inner,end),d=polar(cx,cy,inner,start);
 const large=Math.abs(end-start)>180?1:0, sweep=end<start?0:1, reverse=sweep?0:1;
 return `M ${a.x} ${a.y} A ${outer} ${outer} 0 ${large} ${sweep} ${b.x} ${b.y} L ${c.x} ${c.y} A ${inner} ${inner} 0 ${large} ${reverse} ${d.x} ${d.y} Z`;
}
function angleDifference(a,b){return Math.abs(((a-b+540)%360)-180)}
export function getAspects(positions){
 const bodies=positions;
 const found=[];
 for(let i=0;i<bodies.length;i++)for(let j=i+1;j<bodies.length;j++){
  const a=bodies[i],b=bodies[j];if(ANGLE_BODIES.has(a.body)&&ANGLE_BODIES.has(b.body))continue;const separation=angleDifference(a.eclipticLongitude,b.eclipticLongitude);
  const match=findNearestNatalAspect(separation);
  const aspect=match?{...match,distance:match.deviation}:null;
  if(aspect)found.push({a,b,...aspect,separation});
 }
 return found;
}
export function renderNatalWheel(chart,mount){
 if(mount.__blinkitaAspectSelectionHandler){
  document.removeEventListener("blinkita:natal-aspect-selected",mount.__blinkitaAspectSelectionHandler);
  mount.__blinkitaAspectSelectionHandler=null;
 }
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
   <text class="wheel-zodiac-label" x="${zodiacPos.x}" y="${zodiacPos.y}" fill="#f6e9cc" font-size="14" text-anchor="middle" dominant-baseline="middle" transform="rotate(${rotation} ${zodiacPos.x} ${zodiacPos.y})">${esc(house.name)}</text>
   <text class="wheel-house-number" x="${housePos.x}" y="${housePos.y}" fill="#d9b66d" font-size="18" font-family="Georgia,serif" font-weight="bold" text-anchor="middle" dominant-baseline="middle">${index+1}</text>`);
  const cuspAngle=polar(cx,cy,278,start), boundary=chart.positions.find(p=>p.body==="Ascendent")?.eclipticLongitude;
  const cuspDeg=house.cuspLongitude===undefined?"":"0°";
  cusps.push(`<text class="wheel-cusp-label" x="${cuspAngle.x}" y="${cuspAngle.y}" fill="#b8c9d8" font-size="9" text-anchor="middle" dominant-baseline="middle"><title>Začetek ozvezdja · ekliptična meja ${Number(house.cuspLongitude??0).toFixed(3)}°</title>${esc(cuspDeg)}</text>`);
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
  return `<line class="wheel-aspect-line" data-aspect="${aspects.indexOf(a)}" tabindex="0" role="button" aria-label="${esc(a.a.body+" v aspektu "+a.name+" z "+a.b.body)}" x1="${p1.point.x}" y1="${p1.point.y}" x2="${p2.point.x}" y2="${p2.point.y}" stroke="${a.angle===0||a.angle===180?"#d9a1a1":"#8acbd0"}" stroke-opacity=".55" stroke-width="1.3" stroke-dasharray="${a.angle===60||a.angle===120?"none":"4 3"}"><title>${esc(a.a.body+" – "+a.b.body+" · "+a.name+" · orb "+a.distance.toFixed(2)+"°")}</title></line>`;
 }).join("");
 const bodyItems=[];
 chart.positions.forEach(p=>{
  const q=pointMap.get(p.body);if(!q)return;
  const symbol=SYMBOLS[p.body]||p.body.slice(0,2),retro=(p.motionState||classifyDailyMotion(p.dailyMotionDeg))==="retrograde"?"℞":"";
  const houseMember=chart.houses.find(h=>h.planets.some(x=>x.body===p.body))?.planets.find(x=>x.body===p.body);
  const degree=houseMember?.within??0;
  bodyItems.push(`<g class="wheel-body" data-body="${esc(p.body)}" tabindex="0" role="button" aria-label="${esc(p.body+" "+p.constellation+" "+degree.toFixed(2)+" stopinj"+((p.motionState||classifyDailyMotion(p.dailyMotionDeg))==="retrograde"?", retrogradno":""))}">
   <title>${esc(p.body+" · "+iauConstellationLabel(p.astronomicalConstellation)+" · BLINKITA 13 "+p.constellation+" · "+degree.toFixed(2)+"°"+((p.motionState||classifyDailyMotion(p.dailyMotionDeg))==="retrograde"?" · retrogradno":""))}</title>
   <circle cx="${q.point.x}" cy="${q.point.y}" r="17" fill="#0b2035" stroke="${(p.motionState||classifyDailyMotion(p.dailyMotionDeg))==="retrograde"?"#d9a1a1":"#d9b66d"}" stroke-width="1.5"/>
   <text class="wheel-planet-symbol" x="${q.point.x}" y="${q.point.y+1}" fill="#fff6e5" font-size="${symbol==="AC"?10:19}" font-family="Georgia,serif" font-weight="bold" text-anchor="middle" dominant-baseline="middle">${symbol}</text>
   ${retro? `<text class="wheel-retrograde-symbol" x="${q.point.x+13}" y="${q.point.y-13}" fill="#f0a7a7" font-size="11" font-weight="bold">℞</text>`:""}
   <text class="wheel-planet-degree" x="${q.point.x}" y="${q.point.y+29}" fill="#d8e1e9" font-size="9" text-anchor="middle">${degree.toFixed(1)}°</text>
  </g>`);
 });
 const asc=positionByBody.get("Ascendent"),sun=positionByBody.get("Sonce"),moon=positionByBody.get("Luna");
 const legend=chart.positions.map(p=>{
  const houseIndex=chart.houses.findIndex(h=>h.planets.some(x=>x.body===p.body)),house=houseIndex>=0?houseIndex+1:"—";
  const within=chart.houses[houseIndex]?.planets.find(x=>x.body===p.body)?.within;
  return `<button type="button" class="wheel-planet" data-body="${esc(p.body)}"><span class="wheel-symbol">${SYMBOLS[p.body]||"•"}</span><span><strong>${esc(p.body)} ${(p.motionState||classifyDailyMotion(p.dailyMotionDeg))==="retrograde"?"℞":""}</strong><small>${esc(iauConstellationLabel(p.astronomicalConstellation))} · BLINKITA 13: ${esc(p.constellation)} · ${house}. hiša</small></span><span class="wheel-degree">${p.eclipticLongitude.toFixed(1)}°</span></button>`;
 }).join("");
 const aspectList=aspects.map((a,index)=>{
  const meaning=NATAL_ASPECT_MEANINGS[a.name]||{};
  const themeA=planetThemes[a.a.body]||"življenjsko področje "+a.a.body;
  const themeB=planetThemes[a.b.body]||"življenjsko področje "+a.b.body;
  return `<li class="wheel-aspect-item" data-aspect-item="${index}"><details class="wheel-aspect-native" name="blinkita-natal-wheel-aspects" data-aspect-detail="${index}"><summary class="wheel-aspect"><strong>${esc(a.a.body)} – ${esc(a.b.body)}</strong><span>${esc(a.name)} · orb ${a.distance.toFixed(1)}°</span></summary><div class="wheel-aspect-detail"><div class="aspect-detail"><p>${esc(meaning.intro||"Povezava med planetarnima načeloma.")}</p><p><b>Povezani temi:</b> ${esc(a.a.body)} prinaša ${esc(themeA)}, ${esc(a.b.body)} pa ${esc(themeB)}. Ta aspekt opisuje, kako se ti področji v tvojem zemljevidu srečujeta.</p><p><b>Dar:</b> ${esc(meaning.gift||"Možnost zavestnega sodelovanja obeh načel.")}</p><p><b>Izziv:</b> ${esc(meaning.challenge||"Poišči ravnovesje med obema potrebama.")}</p><p><b>Vprašanje zate:</b> ${esc(meaning.question||"Kako lahko to povezavo uporabiš zavestno?")}</p><small>Odstopanje od natančnega kota: ${a.distance.toFixed(2)}° · razmik: ${a.separation.toFixed(2)}°</small></div></div></details></li>`;
 }).join("");
 mount.innerHTML=`
  <div class="wheel-toolbar"><span class="wheel-note">Smer prikaza: nasprotno smeri urinega kazalca</span><button type="button" class="secondary" id="printNatalChart">Natisni / shrani PDF</button></div>
  <div class="wheel-layout">
   <div class="wheel-svg-wrap"><svg class="natal-wheel" viewBox="0 0 800 800" role="img" aria-label="Natalno kolo BLINKITA 13, 13 ozvezdij in 13 hiš, prikazano v nasprotni smeri urinega kazalca">
    <circle cx="400" cy="400" r="378" fill="#07182a" stroke="#8c754a" stroke-width="1.5"/>
    ${sectors.join("")}${cusps.join("")}
    <circle cx="400" cy="400" r="218" fill="none" stroke="#9eb2c5" stroke-opacity=".6"/>
    <circle cx="400" cy="400" r="142" fill="#0a2035" stroke="#9b8252" stroke-width="1.4"/>
    ${aspectLines}${bodyItems.join("")}
    <text class="wheel-center-kicker" x="400" y="365" fill="#d9b66d" font-size="12" letter-spacing="3" text-anchor="middle">BLINKITA 13</text>
    <text class="wheel-center-title" x="400" y="400" fill="#fff6e5" font-size="22" font-family="Georgia,serif" text-anchor="middle">${esc(asc?.constellation||"Rojstni zemljevid")}</text>
    <text class="wheel-center-meta" x="400" y="428" fill="#aebed0" font-size="12" text-anchor="middle">ASCENDENT</text>
    <text class="wheel-center-meta" x="400" y="452" fill="#aebed0" font-size="11" text-anchor="middle">13 ozvezdij · 13 hiš</text>
   </svg></div>
   <aside class="wheel-side"><div class="eyebrow">TVOJ NEBESNI PODPIS</div><h3>Planeti in pomembne točke</h3>
    <p class="wheel-help">Klikni planet za njegov položaj ali aspekt za razlago povezave med planetoma. ℞ označuje retrogradno gibanje.</p>
    <div class="wheel-legend">${legend}</div>
    <div class="wheel-detail" id="wheelDetail" aria-live="polite">${esc("Sonce v "+(sun?.constellation||"—")+" · Luna v "+(moon?.constellation||"—"))}<br>${esc("Ascendent v "+(asc?.constellation||"—"))}</div>
    <div class="wheel-aspects"><h4>Aspekti planetov in osi</h4><ul>${aspectList||"<li>V tem zemljevidu ni aspektov znotraj izbranih orbov.</li>"}</ul></div>
   </aside>
  </div>`;
 const detailPanel=mount.querySelector("#wheelDetail");
  const selectAspect=(index,forceOpen=false)=>{
   const detail=mount.querySelector('[data-aspect-detail="'+index+'"]');
   if(!detail)return;
   const wasOpen=detail.open;
   mount.querySelectorAll(".wheel-aspect-native").forEach(el=>{el.open=false;});
   detail.open=forceOpen?true:!wasOpen;
  };
  mount.__blinkitaAspectSelectionHandler=event=>{
   if(!mount.isConnected){
    document.removeEventListener("blinkita:natal-aspect-selected",mount.__blinkitaAspectSelectionHandler);
    mount.__blinkitaAspectSelectionHandler=null;
    return;
   }
   const {a,b,source}=event.detail||{};
   if(source==="wheel"||!a||!b)return;
   const index=aspects.findIndex(item=>
    (item.a.body===a&&item.b.body===b)||(item.a.body===b&&item.b.body===a)
   );
   if(index<0)return;
   mount.querySelectorAll(".wheel-aspect-line").forEach(line=>line.classList.remove("selected"));
   const line=mount.querySelector('.wheel-aspect-line[data-aspect="'+index+'"]');
   if(line)line.classList.add("selected");
   mount.querySelectorAll("[data-aspect-item]").forEach(item=>item.classList.toggle("selected",Number(item.dataset.aspectItem)===index));
   selectAspect(index,true);
  };
  document.addEventListener("blinkita:natal-aspect-selected",mount.__blinkitaAspectSelectionHandler);
  mount.querySelectorAll(".wheel-aspect-native").forEach(detail=>{
   detail.addEventListener("toggle",()=>{
    if(detail.open){
     mount.querySelectorAll(".wheel-aspect-native").forEach(other=>{if(other!==detail)other.open=false;});
     const index=Number(detail.dataset.aspectDetail);
     const item=aspects[index];
     if(item)document.dispatchEvent(new CustomEvent("blinkita:natal-aspect-selected",{detail:{a:item.a.body,b:item.b.body,source:"wheel"}}));
    }
   });
  });
  const activateAspectLine=index=>{
   const item=aspects[index];
   if(!item)return;
   selectAspect(index,true);
   document.dispatchEvent(new CustomEvent("blinkita:natal-aspect-selected",{detail:{a:item.a.body,b:item.b.body,source:"wheel"}}));
  };
  mount.querySelectorAll(".wheel-aspect-line").forEach(line=>{
   line.addEventListener("click",()=>activateAspectLine(Number(line.dataset.aspect)));
   line.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();activateAspectLine(Number(line.dataset.aspect));}});
  });
 const select=body=>{
  const p=positionByBody.get(body);if(!p)return;
  const houseIndex=chart.houses.findIndex(h=>h.planets.some(x=>x.body===body));
  const house=houseIndex>=0?chart.houses[houseIndex]:null;
  const member=house?.planets.find(x=>x.body===body);
  mount.querySelectorAll(".wheel-aspect-native").forEach(el=>{el.open=false;});mount.querySelectorAll(".wheel-aspect").forEach(b=>{b.classList.remove("active");b.setAttribute("aria-expanded","false")});
  const interpretation=bodyInterpretations[body];
  const zodiac=zodiacMeanings[p.constellation];
  const houseMeaning=houseIndex>=0?houseMeanings[house.originIndex]:null;
  const motionState=p.motionState||classifyDailyMotion(p.dailyMotionDeg);
  const motionLabel=ANGLE_BODIES.has(body)?"ni relevantno za kotno točko":({retrograde:"retrogradno",direct:"direktno",stationary:"stacionarno",unknown:"smer ni potrjen"}[motionState]);
  const retrogradeMeaning=retrogradeInterpretations[body];
  const retrogradeContext=retrogradeMeaning&&zodiac&&houseMeaning
   ? `<div class="retrograde-context"><p><b>Kako se retrogradnost povezuje s tvojim ozvezdjem in hišo:</b> Retrogradno načelo ${esc(body)} se lahko najprej predeluje skozi lastno simboliko: ${esc(retrogradeMeaning.expression)} Ozvezdje ${esc(p.constellation)} temu doda način izražanja: ${esc(zodiac.expression)}. V ${houseIndex+1}. hiši, ki opisuje ${esc(houseMeaning.domain.toLowerCase())}, se lahko ta notranji proces sreča z vprašanjem ${esc(houseMeaning.core.toLowerCase())}. Skupaj to odpira zelo konkretno temo: kako se ${esc(retrogradeMeaning.title.toLowerCase())} izrazi na tem življenjskem področju in skozi način, ki ga opisuje tvoje ozvezdje. To je simbolna povezava za osebno raziskovanje, ne napoved dogodkov ali trditev o značaju.</p><p><b>Možna opora:</b> ${esc(retrogradeMeaning.gift)}. <b>Na kaj bodi pozoren:</b> ${esc(retrogradeMeaning.challenge)}.</p><p><b>Vprašanje za tvojo konkretno postavitev:</b> Kako se lahko notranji proces, ki ga opisuje retrogradnost, prevede v zavestno izbiro prav na področju ${esc(houseMeaning.title.toLowerCase())}?</p></div>`
   : "";
  const placementIntro=interpretation&&zodiac&&houseMeaning
   ? `<section class="placement-interpretation"><h4>Tvoj osebni izraz · telo, ozvezdje in hiša</h4><p><b>${esc(body)}</b> prinaša ${esc(planetThemes[body]||"svojo simboliko")} v ozvezdje <b>${esc(p.constellation)}</b>, ki poudarja ${esc(zodiac.theme.toLowerCase())}. V tvojem zemljevidu se to izraža skozi <b>${houseIndex+1}. hišo · ${esc(houseMeaning.title)}</b>, področje ${esc(houseMeaning.domain.toLowerCase())}</p><p>V tem ozvezdju se ta življenjska funkcija izraža skozi ${esc(zodiac.expression)}. V ${houseIndex+1}. hiši se srečuje s temo ${esc(houseMeaning.core.toLowerCase())}. Tako dobi simbolika konkreten življenjski kontekst, ki ga lahko raziskuješ skozi svoje izkušnje.</p></section>`
   :"";
  const zodiacPanel=zodiac?`<section class="placement-interpretation"><h4>Ozvezdje ${esc(p.constellation)}</h4><p><b>Osrednja tema:</b> ${esc(zodiac.theme)}</p><p><b>Izraz:</b> ${esc(zodiac.expression)}</p><p><b>Dar:</b> ${esc(zodiac.gift)}</p><p><b>Izziv:</b> ${esc(zodiac.challenge)}</p><p><b>Vprašanje:</b> ${esc(zodiac.question)}</p></section>`:"";
  const housePanel=houseMeaning?`<section class="placement-interpretation"><h4>${houseIndex+1}. hiša · ${esc(houseMeaning.title)}</h4><p><b>Življenjsko področje:</b> ${esc(houseMeaning.domain)}</p><p><b>Osrednja tema:</b> ${esc(houseMeaning.core)}</p><p><b>Dar:</b> ${esc(houseMeaning.gift)}</p><p><b>Napetost:</b> ${esc(houseMeaning.tension)}</p><p><b>Vprašanje:</b> ${esc(houseMeaning.question)}</p></section>`:"";
  detailPanel.innerHTML=`<strong>${esc(p.body)} ${motionState==="retrograde"?"℞":""}</strong><br>Gibanje: ${motionLabel}<br>Astronomsko ozvezdje: ${esc(iauConstellationLabel(p.astronomicalConstellation))}<br>Znamenje BLINKITA 13: ${esc(p.constellation)}<br>Stopinja v znamenju BLINKITA 13: ${(member?.within??0).toFixed(3)}°<br>Ekliptična dolžina: ${p.eclipticLongitude.toFixed(3)}°<br>Natalna hiša: ${house?houseIndex+1:"—"}<br>${pointMeanings[body]?.description? "<br>"+esc(pointMeanings[body].description):""}${placementIntro}${zodiacPanel}${housePanel}${interpretation?`<section class="body-interpretation"><h4>${esc(interpretation.title)}</h4><p>${esc(interpretation.essence)}</p><p><b>Kako se izraža:</b> ${esc(interpretation.expression)}</p><p><b>Dar:</b> ${esc(interpretation.gift)}</p><p><b>Senca:</b> ${esc(interpretation.shadow)}</p><p><b>Pot razvoja:</b> ${esc(interpretation.growth)}</p><p><b>Vprašanje zate:</b> ${esc(interpretation.question)}</p></section>`:""}${motionState==="retrograde"&&retrogradeInterpretations[body]?`<section class="placement-interpretation retrograde-interpretation"><h4>${esc(retrogradeInterpretations[body].title)}</h4><p>${esc(retrogradeInterpretations[body].essence)}</p><p><b>Kako se lahko izraža:</b> ${esc(retrogradeInterpretations[body].expression)}</p><p><b>Dar:</b> ${esc(retrogradeInterpretations[body].gift)}</p><p><b>Izziv:</b> ${esc(retrogradeInterpretations[body].challenge)}</p><p><b>Vprašanje zate:</b> ${esc(retrogradeInterpretations[body].question)}</p>${retrogradeContext}<small>Retrogradnost je izpeljana iz izračunanega dnevnega navideznega gibanja. Vir: ${esc(p.ephemerisSource||"analitični približek natalnega modela")}. Pri približnem modelu je oznaka orientacijska.</small></section>`:""}${p.dailyMotionDeg===null?"": "<br>Dnevno gibanje: "+formatDailyMotion(p.dailyMotionDeg,motionState)+(" · "+motionLabel)}`;
  mount.querySelectorAll(".wheel-planet").forEach(b=>b.classList.toggle("active",b.dataset.body===body));
 };
 mount.querySelectorAll("[data-body]").forEach(el=>{el.addEventListener("click",()=>select(el.dataset.body));if(el.tagName.toLowerCase()==="g")el.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();select(el.dataset.body)}})});
 mount.querySelector("#printNatalChart").addEventListener("click",()=>window.print());
}
