/**
 * BLINKITA 13 · first transit layer
 * Uses the same analytical planetary model and constellation boundaries as
 * natal-core. Positions are approximate; this module must not imply
 * precision-ephemeris timing for exact hits or stations.
 */
import { calculateNatalChart, applyJplChironLongitude, applyJplLunarNodes, applyJplMoonLongitude, applyJplPlanetPositions } from "./natal-core.js";

const ASPECTS = [
  { name: "Konjunkcija", angle: 0, orb: 8 },
  { name: "Sekstil", angle: 60, orb: 5 },
  { name: "Kvadrat", angle: 90, orb: 6 },
  { name: "Trigon", angle: 120, orb: 6 },
  { name: "Opozicija", angle: 180, orb: 8 }
];
const ANGLE_BODIES = new Set(["Ascendent","Descendent","Sredina neba","Dno neba"]);
const ORB_LIMIT = {
  Sonce: 6, Luna: 6, Merkur: 4, Venera: 4, Mars: 4,
  Jupiter: 3, Saturn: 3, Uran: 3, Neptun: 3, Pluton: 3, Kiron: 3
};
const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({
  "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
}[c]));
const norm = value => ((value % 360) + 360) % 360;
const separation = (a,b) => Math.abs(((a-b+540)%360)-180);
const fmt = value => Number(value).toFixed(2)+"°";

function findAspects(transitPositions, natalPositions) {
  const found = [];
  for (const transit of transitPositions) {
    if (ANGLE_BODIES.has(transit.body)) continue;
    for (const natal of natalPositions) {
      const distance = separation(transit.eclipticLongitude, natal.eclipticLongitude);
      const limit = Math.min(ORB_LIMIT[transit.body] || 3, 8);
      const match = ASPECTS
        .map(aspect => ({...aspect, deviation: Math.abs(distance-aspect.angle)}))
        .filter(aspect => aspect.deviation <= Math.min(aspect.orb, limit))
        .sort((a,b) => a.deviation-b.deviation)[0];
      if (match) match.orb = match.deviation;
      if (match) found.push({transit, natal, ...match, separation: distance});
    }
  }
  return found.sort((a,b) => a.orb-b.orb);
}

function houseForConstellation(chart, constellation) {
  const index = chart.houses.findIndex(house => house.name === constellation);
  return index < 0 ? null : index + 1;
}

function aspectMeaning(name) {
  return ({
    Konjunkcija: "Poudarek in zlitje dveh planetarnih tem. Dogajanje lahko postane bolj opazno.",
    Sekstil: "Podporna možnost sodelovanja. Priložnost običajno potrebuje tudi tvojo pobudo.",
    Kvadrat: "Napetost med potrebami, ki kliče po prilagoditvi, odločitvi ali dejanju.",
    Trigon: "Lažji pretok med področjema. Koristno je zavestno uporabiti to, kar že deluje.",
    Opozicija: "Dve strani iste zgodbe postaneta vidni. Ravnovesje se gradi skozi odziv in odnos."
  })[name] || "";
}

export async function renderCurrentTransits(natalChart, mount) {
  if (!natalChart?.positions?.length || !natalChart?.houses?.length || !mount) return;
  const renderSequence = (mount.__blinkitaTransitRenderSequence || 0) + 1;
  mount.__blinkitaTransitRenderSequence = renderSequence;
  const now = new Date();
  const date = now.toISOString().slice(0,10);
  const time = now.toISOString().slice(11,16);
  let transitChart;
  try {
    transitChart = calculateNatalChart({
      date, time,
      latitude: natalChart.latitude,
      longitude: natalChart.longitude,
      utcOffsetHours: 0
    });
  } catch (error) {
    mount.innerHTML = '<p class="empty">Tranzitnega neba trenutno ni mogoče izračunati: '+esc(error.message)+'</p>';
    return;
  }

  let jplStatus = "JPL ni bil uporabljen; planetarni položaji so začasni.";
  try {
    const response = await fetch("/api/natal-ephemeris?datetime=" + encodeURIComponent(transitChart.utc), {
      headers: { Accept: "application/json" }
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.detail || payload.error || "JPL Horizons ni dosegljiv.");
    if (!Number.isFinite(payload.chiron?.longitudeJ2000) || !Number.isFinite(payload.lunarNodes?.northLongitudeJ2000) || !Number.isFinite(payload.lunarNodes?.dailyMotionJ2000) || !Number.isFinite(payload.moon?.longitudeJ2000) || !payload.planets || !["Jupiter","Saturn","Uran","Neptun","Pluton"].every(body => Number.isFinite(payload.planets[body]?.longitudeJ2000) && Number.isFinite(payload.planets[body]?.dailyMotionJ2000))) {
      throw new Error("JPL Horizons ni vrnil vseh zahtevanih položajev.");
    }
    applyJplChironLongitude(transitChart, payload.chiron.longitudeJ2000, payload.source || "NASA/JPL Horizons", payload.chiron.dailyMotionJ2000, payload.chiron.latitudeJ2000);
    applyJplMoonLongitude(transitChart, payload.moon.longitudeJ2000, payload.moon.dailyMotionJ2000, payload.source || "NASA/JPL Horizons", payload.moon.latitudeJ2000);
    applyJplLunarNodes(transitChart, payload.lunarNodes.northLongitudeJ2000, payload.source || "NASA/JPL Horizons", payload.lunarNodes.dailyMotionJ2000);
    applyJplPlanetPositions(transitChart, payload.planets, payload.source || "NASA/JPL Horizons");
    jplStatus = "Luna, Kiron, lunina vozla ter Jupiter, Saturn, Uran, Neptun in Pluton preverjeni z NASA/JPL Horizons.";
  } catch (error) {
    jplStatus = "JPL položaji planetov, Kirona, Lune in luninih vozlov uporabljajo začasni izračun: " + String(error?.message || error);
  }

  if (mount.__blinkitaTransitRenderSequence !== renderSequence || !mount.isConnected) return;

  const transits = transitChart.positions.filter(p => !ANGLE_BODIES.has(p.body));
  const natal = natalChart.positions;
  const aspects = findAspects(transits, natal);
  const positions = transits.map(p => {
    const house = houseForConstellation(natalChart, p.constellation);
    return { ...p, natalHouse: house };
  });
  const exactLabel = now.toLocaleString("sl-SI", { dateStyle:"long", timeStyle:"short" }) + " · UTC " + date + " " + time;

  const rows = positions.map(p => `
    <tr>
      <td><button type="button" class="transit-position-trigger" data-transit-body="${esc(p.body)}" aria-expanded="false"><strong>${esc(p.body)}${p.retrograde ? " ℞" : ""}</strong></button></td>
      <td>${esc(p.constellation)}</td>
      <td>${p.natalHouse ? p.natalHouse+". hiša" : "—"}</td>
      <td>${fmt(p.eclipticLongitude)}</td>
      <td>${p.dailyMotionDeg === null ? "—" : (p.dailyMotionDeg < 0 ? "retrogradno" : "direktno")}</td>
    </tr>`).join("");

  const aspectCards = aspects.length ? aspects.map(a => `
    <details class="transit-aspect" name="blinkita-transit-aspects">
      <summary>
        <strong>${esc(a.transit.body)} → ${esc(a.natal.body)}</strong>
        <span>${esc(a.name)} · orb ${fmt(a.orb)}</span>
      </summary>
      <div class="transit-aspect-copy">
        <p>${esc(aspectMeaning(a.name))}</p>
        <p><b>Tranzitni planet:</b> ${esc(a.transit.body)} v ${esc(a.transit.constellation)}, v tvoji ${houseForConstellation(natalChart,a.transit.constellation) || "—"}. hiši.</p>
        <p><b>Natalna točka:</b> ${esc(a.natal.body)} v ${esc(a.natal.constellation)}.</p>
        <small>Razmik: ${fmt(a.separation)} · odstopanje od aspekta: ${fmt(a.orb)}</small>
      </div>
    </details>`).join("") : '<p class="empty">V izbranih orbih trenutno ni zaznanih glavnih aspektov.</p>';

  mount.__blinkitaTransitDiagnostics = { capturedAt: new Date().toISOString(), status: jplStatus };
  console.debug("[BLINKITA 13 internal transit ephemeris diagnostics]", mount.__blinkitaTransitDiagnostics);

  mount.innerHTML = `
    <div class="transit-intro">
      <p><strong>Trenutni nebesni položaji</strong></p>
      <p>${esc(exactLabel)}</p>
      <p>Tranzitna hiša je določena po ozvezdju, skozi katero planet prehaja v tvojem osebnem zaporedju 13 hiš.</p>
    </div>
    <div class="table-wrap">
      <table class="transit-table">
        <thead><tr><th>Planet</th><th>Ozvezdje</th><th>Tvoja hiša</th><th>Dolžina</th><th>Gibanje</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
    <div id="transitPositionDetail" class="transit-position-detail" aria-live="polite">Izberi planet v zgornji tabeli za podrobnosti njegove trenutne postavitve.</div>
    <div class="transit-aspects">
      <h3>Tranziti na tvoje rojstne točke</h3>
      <p class="hint">Odpri posamezen aspekt za kratko razlago. Seznam prikazuje glavne aspekte znotraj uporabljenih orbov.</p>
      ${aspectCards}
    </div>
  `;
  const positionDetail=mount.querySelector("#transitPositionDetail");
  mount.querySelectorAll("[data-transit-body]").forEach(button=>button.addEventListener("click",()=>{
    const position=positions.find(item=>item.body===button.dataset.transitBody);
    if(!position)return;
    mount.querySelectorAll("[data-transit-body]").forEach(item=>item.setAttribute("aria-expanded",String(item===button)));
    positionDetail.innerHTML='<h3>'+esc(position.body)+(position.retrograde?' ℞':'')+' · trenutna postavitev</h3><p><strong>Ozvezdje BLINKITA 13:</strong> '+esc(position.constellation)+'</p><p><strong>Področje osebnega zemljevida:</strong> '+(position.natalHouse?position.natalHouse+'. hiša':'ni določeno')+'</p><p><strong>Ekliptična dolžina:</strong> '+fmt(position.eclipticLongitude)+'</p><p><strong>Gibanje:</strong> '+(position.dailyMotionDeg===null?'ni določeno':position.dailyMotionDeg<0?'retrogradno':'direktno')+'</p><p>Ta prikaz pokaže, kje se trenutno nahaja planet v tvojem zaporedju 13 ozvezdij in katero področje osebnega zemljevida je povezano z njegovim prehodom.</p>';
    positionDetail.scrollIntoView?.({behavior:"smooth",block:"nearest"});
  }));
  mount.querySelectorAll(".transit-aspect").forEach(detail=>detail.addEventListener("toggle",()=>{
    if(detail.open)mount.querySelectorAll(".transit-aspect").forEach(other=>{if(other!==detail)other.open=false;});
  }));
}
