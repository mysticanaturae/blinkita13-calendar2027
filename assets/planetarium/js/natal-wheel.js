const SYMBOLS = {
  "Sonce":"☉","Luna":"☽","Merkur":"☿","Venera":"♀","Mars":"♂",
  "Jupiter":"♃","Saturn":"♄","Uran":"♅","Neptun":"♆","Pluton":"♇","Ascendent":"AC"
};
const COLORS = ["#d9b66d","#8acbd0","#d9a1a1","#b6a5dc","#a9c88c","#d7b58d","#88a9d2"];
const NS = "http://www.w3.org/2000/svg";
const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function polar(cx, cy, radius, angle) {
  const a = angle * Math.PI / 180;
  return { x: cx + radius * Math.cos(a), y: cy + radius * Math.sin(a) };
}
function annularPath(cx, cy, outer, inner, start, end) {
  const a = polar(cx,cy,outer,start), b = polar(cx,cy,outer,end);
  const c = polar(cx,cy,inner,end), d = polar(cx,cy,inner,start);
  const large = end-start > 180 ? 1 : 0;
  return `M ${a.x} ${a.y} A ${outer} ${outer} 0 ${large} 1 ${b.x} ${b.y} L ${c.x} ${c.y} A ${inner} ${inner} 0 ${large} 0 ${d.x} ${d.y} Z`;
}
export function renderNatalWheel(chart, mount, detail) {
  if (!chart?.houses?.length || chart.houses.length !== 13) {
    mount.innerHTML = '<p class="empty">Za prikaz kolesa potrebujemo vseh 13 izračunanih hiš.</p>';
    return;
  }
  const cx=400, cy=400, outer=365, zodiacInner=292, houseInner=218;
  let angle=-90;
  const sectors=[];
  chart.houses.forEach((house,index)=>{
    const span=360*house.width/360;
    const start=angle, end=angle+span, mid=(start+end)/2;
    const p=polar(cx,cy,326,mid), h=polar(cx,cy,253,mid);
    const color=COLORS[index%COLORS.length];
    let rotation=mid+90;
    if(rotation>90 && rotation<270) rotation+=180;
    sectors.push(`
      <path d="${annularPath(cx,cy,outer,zodiacInner,start,end)}" fill="${color}" fill-opacity=".13" stroke="#9eb2c5" stroke-opacity=".45" stroke-width="1"/>
      <path d="M ${polar(cx,cy,zodiacInner,start).x} ${polar(cx,cy,zodiacInner,start).y} L ${polar(cx,cy,houseInner,start).x} ${polar(cx,cy,houseInner,start).y}" stroke="#9eb2c5" stroke-opacity=".35"/>
      <text x="${p.x}" y="${p.y}" fill="#f6e9cc" font-size="15" text-anchor="middle" dominant-baseline="middle" transform="rotate(${rotation} ${p.x} ${p.y})">${esc(house.name)}</text>
      <text x="${h.x}" y="${h.y}" fill="#d9b66d" font-size="18" font-family="Georgia,serif" font-weight="bold" text-anchor="middle" dominant-baseline="middle">${index+1}</text>`);
    angle=end;
  });
  const bodyItems=[];
  chart.houses.forEach((house,houseIndex)=>{
    house.planets.forEach((planet,index)=>{
      const sectorStart=-90+chart.houses.slice(0,houseIndex).reduce((sum,h)=>sum+360*h.width/360,0);
      const sectorSpan=360*house.width/360;
      const within=Math.max(0,Math.min(house.width,planet.within));
      const a=sectorStart+sectorSpan*(within/house.width);
      const lane=166+(index%3)*23;
      const pos=polar(cx,cy,lane,a);
      const symbol=SYMBOLS[planet.body]||planet.body.slice(0,2);
      const title=planet.body+" · "+house.name+" · "+planet.value.toFixed(2)+"°";
      bodyItems.push(`
        <g class="wheel-body" data-body="${esc(planet.body)}" tabindex="0" role="button" aria-label="${esc(title)}">
          <title>${esc(title)}</title>
          <circle cx="${pos.x}" cy="${pos.y}" r="17" fill="#0b2035" stroke="#d9b66d" stroke-width="1.4"/>
          <text x="${pos.x}" y="${pos.y+1}" fill="#fff6e5" font-size="${symbol==="AC"?10:19}" font-family="Georgia,serif" font-weight="bold" text-anchor="middle" dominant-baseline="middle">${symbol}</text>
        </g>`);
    });
  });
  const asc=chart.positions.find(p=>p.body==="Ascendent");
  const sun=chart.positions.find(p=>p.body==="Sonce");
  const moon=chart.positions.find(p=>p.body==="Luna");
  mount.innerHTML=`
    <div class="wheel-layout">
      <div class="wheel-svg-wrap">
        <svg class="natal-wheel" viewBox="0 0 800 800" role="img" aria-label="Osebno astrološko kolo BLINKITA 13 z 13 neenakimi hišami, 13 ozvezdji in planeti">
          <circle cx="400" cy="400" r="378" fill="#07182a" stroke="#8c754a" stroke-width="1.5"/>
          ${sectors.join("")}
          <circle cx="400" cy="400" r="218" fill="none" stroke="#9eb2c5" stroke-opacity=".6"/>
          <circle cx="400" cy="400" r="142" fill="#0a2035" stroke="#9b8252" stroke-width="1.4"/>
          <circle cx="400" cy="400" r="112" fill="none" stroke="#34516e" stroke-dasharray="3 6"/>
          ${bodyItems.join("")}
          <text x="400" y="365" fill="#d9b66d" font-size="12" letter-spacing="3" text-anchor="middle">BLINKITA 13</text>
          <text x="400" y="400" fill="#fff6e5" font-size="22" font-family="Georgia,serif" text-anchor="middle">${esc(asc?.constellation||"Rojstni zemljevid")}</text>
          <text x="400" y="428" fill="#aebed0" font-size="12" text-anchor="middle">ASCENDENT</text>
          <text x="400" y="452" fill="#aebed0" font-size="11" text-anchor="middle">13 ozvezdij · 13 hiš</text>
        </svg>
      </div>
      <aside class="wheel-side">
        <div class="eyebrow">TVOJ NEBESNI PODPIS</div>
        <h3>Planetarni položaji</h3>
        <p class="wheel-help">Izberi simbol na kolesu ali planet na seznamu za podrobnosti.</p>
        <div class="wheel-legend">
          ${chart.positions.map(p=>`<button type="button" class="wheel-planet" data-body="${esc(p.body)}"><span class="wheel-symbol">${SYMBOLS[p.body]||"•"}</span><span><strong>${esc(p.body)}</strong><small>${esc(p.constellation)}</small></span><span class="wheel-degree">${p.eclipticLongitude.toFixed(1)}°</span></button>`).join("")}
        </div>
        <div class="wheel-detail" id="wheelDetail" aria-live="polite">${esc("Sonce v "+(sun?.constellation||"—")+" · Luna v "+(moon?.constellation||"—"))}<br>${esc("Ascendent v "+(asc?.constellation||"—"))}</div>
      </aside>
    </div>`;
  const detailPanel = mount.querySelector("#wheelDetail");
  const select = body => {
    const p=chart.positions.find(item=>item.body===body);
    if(!p)return;
    const houseIndex=chart.houses.findIndex(h=>h.planets.some(item=>item.body===body));
    const house=houseIndex>=0?chart.houses[houseIndex]:null;
    if(detailPanel) detailPanel.innerHTML=`<strong>${esc(p.body)}</strong><br>Ozvezdje: ${esc(p.constellation)}<br>Ekliptična dolžina: ${p.eclipticLongitude.toFixed(3)}°<br>Natalna hiša: ${house?houseIndex+1:"—"}`;
    mount.querySelectorAll(".wheel-planet").forEach(b=>b.classList.toggle("active",b.dataset.body===body));
  };
  mount.querySelectorAll("[data-body]").forEach(el=>{
    el.addEventListener("click",()=>select(el.dataset.body));
    if(el.tagName.toLowerCase()==="g")el.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();select(el.dataset.body)}});
  });
}
