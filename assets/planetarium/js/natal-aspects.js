/**
 * BLINKITA 13 · natal aspect matrix
 * Calculates angular aspects from the actual ecliptic longitudes of the
 * eleven selected celestial bodies. It does not use sign adjacency.
 */
import { NATAL_ASPECTS, NATAL_ASPECT_MEANINGS, findNearestNatalAspect } from "./natal-aspect-data.js";
import { zodiacMeanings, houseMeanings } from "./natal-interpretations.js";

const BODY_ORDER = ["Sonce","Luna","Merkur","Venera","Mars","Jupiter","Saturn","Uran","Neptun","Pluton","Kiron"];
const THEMES = {
  Sonce:"identiteta, vitalnost in življenjska smer", Luna:"čustvene potrebe in občutek varnosti",
  Merkur:"mišljenje, učenje in sporazumevanje", Venera:"vrednote, privlačnost in povezovanje",
  Mars:"pobuda, želja in uveljavljanje", Jupiter:"rast, zaupanje in širjenje obzorij",
  Saturn:"odgovornost, meje in potrpežljivost", Uran:"svoboda, prenova in nepričakovani premiki",
  Neptun:"domišljija, občutljivost in ideali", Pluton:"globoka sprememba, moč in skriti vzorci",
  Kiron:"ranljivost, učenje in integracija izkušenj"
};
const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const norm = value => ((value % 360) + 360) % 360;
const separation = (a,b) => Math.abs(((a-b+540)%360)-180);
export function nearestAspect(angle) {
  const aspect = findNearestNatalAspect(angle);
  return aspect ? {...aspect, deviation:aspect.deviation} : null;
}
export function classifyAspectMotion(a,b,aspect) {
  const reliable = p => Number.isFinite(p?.dailyMotionDeg) &&
    Number.isFinite(p?.eclipticLongitude) &&
    typeof p.ephemerisSource === "string" &&
    p.ephemerisSource.includes("NASA/JPL Horizons");
  if (!reliable(a) || !reliable(b)) return "Smer približevanja ni potrjena z gibanjem JPL obeh teles.";

  const signedDelta = ((a.eclipticLongitude-b.eclipticLongitude+540)%360)-180;
  const angle = Math.abs(signedDelta);
  const deviation = Math.abs(angle-aspect.angle);
  if (deviation < 1e-8) return "Aspekt je na rojstni trenutek eksakten.";

  // Instantaneous derivative of angular distance; avoids a one-day step
  // jumping across exactness and reversing the applying/separating label.
  const angleRate = Math.sign(signedDelta) * (a.dailyMotionDeg-b.dailyMotionDeg);
  const deviationRate = Math.sign(angle-aspect.angle) * angleRate;
  if (Math.abs(deviationRate) < 0.0001) return "Skoraj stacionarno glede na ta aspekt.";
  return deviationRate < 0
    ? "Aspekt se približuje (ocena iz JPL gibanja)."
    : "Aspekt se oddaljuje (ocena iz JPL gibanja).";
}
export function calculateNatalAspectMatrix(chart) {
  if (!chart || !Array.isArray(chart.positions)) throw new Error("Za aspektno matriko potrebujemo veljaven rojstni zemljevid.");
  const byName = new Map(chart.positions.map(position => [position.body,position]));
  const bodies = BODY_ORDER.map(name => byName.get(name)).filter(position =>
    position && Number.isFinite(position.eclipticLongitude)
  );
  const aspects = [];
  for (let i=0;i<bodies.length;i++) for (let j=i+1;j<bodies.length;j++) {
    const a=bodies[i], b=bodies[j], angle=separation(a.eclipticLongitude,b.eclipticLongitude);
    const aspect=nearestAspect(angle);
    if (aspect) aspects.push({
      a,b,name:aspect.name,short:aspect.short,exactAngle:aspect.angle,
      actualAngle:angle,deviation:aspect.deviation,allowedOrb:aspect.orb,
      motion:classifyAspectMotion(a,b,aspect)
    });
  }
  return { bodies, aspects, expectedBodies:BODY_ORDER, missingBodies:BODY_ORDER.filter(name=>!byName.has(name)) };
}
export function renderNatalAspectMatrix(chart,mount) {
  if(mount.__blinkitaAspectSelectionHandler){
    document.removeEventListener("blinkita:natal-aspect-selected",mount.__blinkitaAspectSelectionHandler);
    mount.__blinkitaAspectSelectionHandler=null;
  }
  const result=calculateNatalAspectMatrix(chart);
  if (result.bodies.length !== BODY_ORDER.length) {
    mount.innerHTML = '<p class="aspect-matrix-warning">Matrika potrebuje vseh 11 teles. Trenutno manjkajo: '+esc(result.missingBodies.join(", ")||"neveljavni položaji")+'.</p>';
    return result;
  }

  const houseForBody=body=>{
    const index=chart.houses.findIndex(house=>house.planets.some(entry=>entry.body===body));
    return index>=0?{index,meaning:houseMeanings[chart.houses[index].originIndex]}:null;
  };
  const aspectCounts=NATAL_ASPECTS.map(aspect=>({name:aspect.name,count:result.aspects.filter(item=>item.name===aspect.name).length})).filter(item=>item.count>0);
  const connected=result.bodies.map(body=>({
    body,
    links:result.aspects.filter(item=>item.a.body===body.body||item.b.body===body.body),
    house:houseForBody(body.body),
    zodiac:zodiacMeanings[body.constellation]
  })).sort((a,b)=>b.links.length-a.links.length);
  const maxConnections=connected.length?connected[0].links.length:0;
  const centralBodies=connected.filter(item=>item.links.length===maxConnections&&maxConnections>0);
  const connectedHighlights=connected.filter(item=>item.links.length>0).slice(0,4);
  const centralNarrative=centralBodies.map(item=>{
    const partners=item.links.map(link=>{
      const partner=link.a.body===item.body.body?link.b:link.a;
      return esc(link.name.toLowerCase())+' z '+esc(partner.body)+' ('+esc(THEMES[partner.body])+(partner.constellation?' · '+esc(partner.constellation):'')+')';
    });
    const location=[item.body.constellation,item.zodiac?.theme,item.house?.meaning.title.toLowerCase()].filter(Boolean).map(esc).join(' · ');
    return '<p><strong>'+esc(item.body.body)+'</strong> ('+esc(THEMES[item.body.body])+') je osrednje vozlišče. Njegova postavitev: '+(location||'osebna postavitev ni v celoti določena')+'. Povezano je z '+partners.join('; ')+'. Tako se njegova tema srečuje z več različnimi področji in načeli v istem zemljevidu.</p>';
  }).join('');
  const redThread=centralNarrative||'<p>Ker med osrednjimi telesi ni zaznanih aspektov znotraj izbranih orbov, iz geometrije aspektov ni mogoče izpeljati osrednje povezovalne niti. Posamezne postavitve ozvezdij in hiš so še vedno na voljo za ločeno raziskovanje.</p>';

  const constellationCounts=Object.entries(result.bodies.reduce((counts,body)=>{
    if(body.constellation)counts[body.constellation]=(counts[body.constellation]||0)+1;
    return counts;
  },{})).map(([name,count])=>({name,count})).sort((a,b)=>b.count-a.count);
  const houseCounts=chart.houses.map((house,index)=>({
    index,meaning:houseMeanings[house.originIndex],count:result.bodies.filter(body=>houseForBody(body.body)?.index===index).length
  })).filter(item=>item.count>0&&item.meaning).sort((a,b)=>b.count-a.count);
  const maxConstellation=constellationCounts.length?constellationCounts[0].count:0;
  const maxHouse=houseCounts.length?houseCounts[0].count:0;
  const chartSynthesis='<section class="chart-synthesis"><h3>Celostni portret rojstnega zemljevida</h3>'+'<div class="chart-synthesis-block"><h4>Rdeča nit zemljevida</h4>'+redThread+'</div>'+
    '<p>Ta pregled povezuje 11 osrednjih teles, njihove BLINKITA 13 konstelacije, osebne hiše in zaznane aspekte. Prikazuje ponavljajoče se poudarke v izračunanih podatkih; njihov pomen ostaja simbolna interpretacija.</p>'+
    (centralBodies.length?'<div class="chart-synthesis-block"><h4>Najmočnejša vozlišča povezav</h4><p>'+centralBodies.map(item=>'<strong>'+esc(item.body.body)+'</strong> ('+item.links.length+' aspektov'+(item.house?' · '+esc(item.house.meaning.title.toLowerCase()):'')+(item.body.constellation?' · '+esc(item.body.constellation):'')+')').join('; ')+'. Telo z največ povezavami je stičišče več različnih načel v tem zemljevidu.</p></div>':'<div class="chart-synthesis-block"><h4>Vozlišča povezav</h4><p>V izbranih orbih ni zaznanih aspektov med osrednjimi telesi, zato osrednjega povezovalnega telesa ni mogoče določiti.</p></div>')+
    (maxConstellation?'<div class="chart-synthesis-block"><h4>Ponavljajoča se ozvezdja</h4><p>'+constellationCounts.filter(item=>item.count===maxConstellation).map(item=>'<strong>'+esc(item.name)+'</strong> ('+item.count+' teles)').join('; ')+'. To so konstelacije, v katerih je razporejenih največ osrednjih teles.</p></div>':'')+
    (maxHouse?'<div class="chart-synthesis-block"><h4>Poudarjena življenjska področja</h4><p>'+houseCounts.filter(item=>item.count===maxHouse).map(item=>'<strong>'+esc(item.meaning.title)+'</strong> ('+item.count+' teles)').join('; ')+'. Hišna razporeditev pokaže, na katerih področjih se zbere največ osrednjih teles.</p></div>':'')+
    (aspectCounts.length?'<div class="chart-synthesis-block"><h4>Ritem aspektov</h4><p>'+aspectCounts.map(item=>esc(item.name.toLowerCase())+': '+item.count).join(' · ')+'. Število posameznih aspektov je opis geometrije zemljevida, ne lestvica njegove kakovosti.</p></div>':'')+
    '<div class="chart-synthesis-block"><h4>Kako se poudarki povezujejo</h4>'+(connectedHighlights.length?'<ul>'+connectedHighlights.map(item=>'<li><strong>'+esc(item.body.body)+'</strong>: '+esc(THEMES[item.body.body])+(item.body.constellation?' · '+esc(item.body.constellation):'')+(item.zodiac?' · '+esc(item.zodiac.theme):'')+(item.house?' · '+esc(item.house.meaning.title.toLowerCase()):'')+' · '+item.links.length+' zaznanih aspektov.</li>').join('')+'</ul>':'<p>Med osrednjimi telesi ni zaznanih aspektov znotraj izbranih orbov. Položaje ozvezdij in hiš lahko še vedno bereš posamezno.</p>')+'</div>'+
    '<p class="chart-synthesis-note">Sinteza temelji na dejanskih položajih in izračunanih kotnih razdaljah v tem rojstnem zemljevidu. Ne sklepa o osebnosti, dogodkih ali usodi zunaj simbolnega interpretativnega okvira.</p></section>';
  const lookup=new Map();
  result.aspects.forEach(item=>{
    lookup.set(item.a.body+"|"+item.b.body,item);
    lookup.set(item.b.body+"|"+item.a.body,item);
  });
  const header='<thead><tr><th scope="col">Telo</th>'+result.bodies.map(p=>'<th scope="col" title="'+esc(p.body)+'">'+esc(p.body)+'</th>').join("")+'</tr></thead>';
  const rows=result.bodies.map(row=>{
    const cells=result.bodies.map(col=>{
      if(row.body===col.body)return '<td class="aspect-diagonal">—</td>';
      const item=lookup.get(row.body+"|"+col.body);
      if(!item)return '<td class="aspect-empty" title="Ni aspekta znotraj izbranih orbov">·</td>';
      return '<td><button type="button" class="aspect-cell" data-aspect-key="'+esc(item.a.body+"|"+item.b.body)+'" aria-label="'+esc(item.a.body+" "+item.name+" "+item.b.body+", odmik "+item.deviation.toFixed(2)+" stopinje")+'">'+esc(item.short)+'<small>'+item.deviation.toFixed(1)+'°</small></button></td>';
    }).join("");
    return '<tr><th scope="row">'+esc(row.body)+'</th>'+cells+'</tr>';
  }).join("");
  const list=result.aspects.map((item,index)=>'<button type="button" class="aspect-result" data-aspect-index="'+index+'"><strong>'+esc(item.a.body)+' · '+esc(item.name)+' · '+esc(item.b.body)+'</strong><span>'+item.actualAngle.toFixed(2)+'° razmik · odmik '+item.deviation.toFixed(2)+'°</span></button>').join("");
  const networks=result.bodies.map(body=>({body,links:result.aspects.filter(item=>item.a.body===body.body||item.b.body===body.body)})).filter(group=>group.links.length>=2);
  const networkButtons=networks.map((group,index)=>'<button type="button" class="aspect-network-result" data-network-index="'+index+'"><strong>'+esc(group.body.body)+'</strong><span>'+group.links.length+' povezanih aspektov · '+esc(group.links.map(item=>item.name).join(', '))+'</span></button>').join("");
  const networkSection='<div class="aspect-network"><h3>Celostna sinteza povezav</h3><p>Izberi telo z več aspekti in poglej, kako se njegove različne povezave sestavljajo v širšo temo osebnega zemljevida.</p>'+(networkButtons||'<p>Za celostno sintezo sta potrebni vsaj dve zaznani povezavi istega telesa.</p>')+'</div>';
  mount.innerHTML=chartSynthesis+'<div class="aspect-matrix-scroll"><table class="aspect-matrix-table">'+header+'<tbody>'+rows+'</tbody></table></div>'+
    '<p class="aspect-matrix-note">Matrika primerja dejanske ekliptične dolžine vseh 11 teles. Aspekt se določi po kotni razdalji, ne po sosedstvu ozvezdij. Število zaznanih povezav: '+result.aspects.length+'.</p>'+
    '<div class="aspect-matrix-results"><h3>Zaznani aspekti</h3>'+(list||'<p>V izbranih orbih ni zaznanih aspektov.</p>')+'</div>'+networkSection+
    '<div class="aspect-matrix-detail" id="aspectMatrixDetail" aria-live="polite">Izberi povezavo v matriki ali sintezo telesa za podrobnosti.</div>'+
    '<p class="aspect-matrix-note">Odmik je razlika med dejanskim kotom in natančnim aspektom. Smer približevanja oziroma oddaljevanja prikažemo samo, kadar je gibanje obeh teles dovolj zanesljivo določeno.</p>';
  const detail=mount.querySelector("#aspectMatrixDetail");
  const revealDetail=()=>{detail.classList.add("is-visible");detail.scrollIntoView?.({behavior:"smooth",block:"nearest"});};
  const show=(item,notify=true)=>{
    if(notify)document.dispatchEvent(new CustomEvent("blinkita:natal-aspect-selected",{detail:{a:item.a.body,b:item.b.body}}));
    const meaning=NATAL_ASPECT_MEANINGS[item.name]||{};
    const placementFor=position=>{
      const zodiac=zodiacMeanings[position.constellation];
      const houseIndex=chart.houses.findIndex(house=>house.planets.some(entry=>entry.body===position.body));
      const house=houseIndex>=0?houseMeanings[chart.houses[houseIndex].originIndex]:null;
      if(!zodiac&&!house)return '<section class="aspect-placement"><h4>'+esc(position.body)+' · osebna postavitev</h4><p>Podatki o ozvezdju ali hiši za to telo niso na voljo.</p></section>';
      return '<section class="aspect-placement"><h4>'+esc(position.body)+' · '+esc(position.constellation||"ozvezdje ni določeno")+(house?' · '+(houseIndex+1)+'. hiša':"")+'</h4>'+
        (zodiac?'<p><strong>Izraz ozvezdja:</strong> '+esc(zodiac.expression)+'</p><p><strong>Osrednja tema:</strong> '+esc(zodiac.theme)+'</p>':"")+
        (house?'<p><strong>Življenjsko področje:</strong> '+esc(house.domain)+'</p><p><strong>Tema hiše:</strong> '+esc(house.core)+'</p>':"")+
        '</section>';
    };
    const placementA=placementFor(item.a),placementB=placementFor(item.b);
    const houseA=chart.houses.findIndex(house=>house.planets.some(entry=>entry.body===item.a.body));
    const houseB=chart.houses.findIndex(house=>house.planets.some(entry=>entry.body===item.b.body));
    const zodiacA=zodiacMeanings[item.a.constellation],zodiacB=zodiacMeanings[item.b.constellation];
    const houseMeaningA=houseA>=0?houseMeanings[chart.houses[houseA].originIndex]:null,houseMeaningB=houseB>=0?houseMeanings[chart.houses[houseB].originIndex]:null;
    const synthesis='<section class="aspect-placement aspect-placement-synthesis"><h4>Kako se aspekt izraža v tvojem zemljevidu</h4><p>'+esc(item.a.body)+' prinaša '+esc(THEMES[item.a.body])+' skozi '+esc(item.a.constellation||"svojo postavitev")+(houseMeaningA?' in področje '+esc(houseMeaningA.title.toLowerCase()):"")+'. '+esc(item.b.body)+' prinaša '+esc(THEMES[item.b.body])+' skozi '+esc(item.b.constellation||"svojo postavitev")+(houseMeaningB?' in področje '+esc(houseMeaningB.title.toLowerCase()):"")+'.</p><p>Aspekt '+esc(item.name.toLowerCase())+' opisuje odnos med tema načeloma. Njegov osebni kontekst nastane iz njunega dejanskega položaja, ozvezdij in hiš. To je simbolna interpretacija povezave, ne napoved dogodkov.</p></section>';
    detail.innerHTML='<h3>'+esc(item.a.body)+' · '+esc(item.name)+' · '+esc(item.b.body)+'</h3>'+
      '<p>'+esc(meaning.intro)+'</p>'+
      '<p><strong>Povezani temi:</strong> '+esc(item.a.body)+': '+esc(THEMES[item.a.body])+'; '+esc(item.b.body)+': '+esc(THEMES[item.b.body])+'.</p>'+
      synthesis+placementA+placementB+
      '<p><strong>Dar:</strong> '+esc(meaning.gift)+'</p>'+
      '<p><strong>Izziv:</strong> '+esc(meaning.challenge)+'</p>'+
      '<p><strong>Vprašanje zate:</strong> '+esc(meaning.question)+'</p>'+
      '<small>Natančni kot: '+item.exactAngle+'° · dejanski razmik: '+item.actualAngle.toFixed(3)+'° · odmik: '+item.deviation.toFixed(3)+'° · dovoljeni orb: '+item.allowedOrb+'°</small>'+
      '<p class="aspect-motion">'+esc(item.motion)+'</p>';
    revealDetail();
  };

  const showNetwork=group=>{
    const body=group.body,links=group.links;
    const flowing=links.filter(item=>item.name==="Trigon"||item.name==="Sekstil");
    const tense=links.filter(item=>item.name==="Kvadrat"||item.name==="Opozicija");
    const fused=links.filter(item=>item.name==="Konjunkcija");
    const houseFor=position=>{const index=chart.houses.findIndex(house=>house.planets.some(entry=>entry.body===position.body));return index>=0?houseMeanings[chart.houses[index].originIndex]:null;};
    const bodyZodiac=zodiacMeanings[body.constellation],bodyHouse=houseFor(body);
    const relationLines=links.map(item=>{
      const partner=item.a.body===body.body?item.b:item.a,partnerHouse=houseFor(partner),partnerZodiac=zodiacMeanings[partner.constellation];
      return '<li><strong>'+esc(item.name)+' z '+esc(partner.body)+'</strong>: '+esc(THEMES[partner.body])+(partner.constellation?' · ozvezdje '+esc(partner.constellation):'')+(partnerZodiac?' ('+esc(partnerZodiac.theme)+')':'')+(partnerHouse?' · '+esc(partnerHouse.title.toLowerCase()):'')+' · odmik '+item.deviation.toFixed(2)+'° od natančnega aspekta.</li>';
    }).join("");
    const quality=[];
    if(flowing.length)quality.push('Podporne povezave ('+flowing.length+'): '+flowing.map(item=>item.name.toLowerCase()+' z '+(item.a.body===body.body?item.b.body:item.a.body)).join(', ')+'. Te povezave lahko olajšajo sodelovanje in pretok.');
    if(tense.length)quality.push('Napetostne povezave ('+tense.length+'): '+tense.map(item=>item.name.toLowerCase()+' z '+(item.a.body===body.body?item.b.body:item.a.body)).join(', ')+'. Te povezave lahko izpostavijo različne potrebe in zahtevajo zavestno usklajevanje.');
    if(fused.length)quality.push('Povezave zlitja ('+fused.length+'): '+fused.map(item=>'konjunkcija z '+(item.a.body===body.body?item.b.body:item.a.body)).join(', ')+'. Tu se načeli pogosto izražata skupaj in ju je koristno najprej razločiti.');
    const placement='<p><strong>Osebni kontekst:</strong> '+esc(body.constellation||'ozvezdje ni določeno')+(bodyZodiac?' · '+esc(bodyZodiac.theme):'')+(bodyHouse?' · '+esc(bodyHouse.title.toLowerCase())+' ('+esc(bodyHouse.domain)+')':'')+'.</p>';
    const balance='<section class="aspect-placement aspect-placement-synthesis"><h4>Kako se povezave sestavljajo</h4>'+quality.map(line=>'<p>'+esc(line)+'</p>').join("")+'<p>Podporne in napetostne povezave se lahko pojavijo hkrati. To ni ocena, ali je zemljevid dober ali slab, temveč prikaz različnih načinov, kako se isto življenjsko načelo srečuje z drugimi.</p></section>';
    detail.innerHTML='<h3>Celostna sinteza · '+esc(body.body)+'</h3><p>'+esc(body.body)+' je povezovalno središče '+links.length+' zaznanih aspektov. Njegova tema, '+esc(THEMES[body.body])+', se srečuje z več različnimi načeli in življenjskimi področji.</p>'+placement+balance+'<section class="aspect-placement"><h4>Vse povezave tega telesa</h4><ul>'+relationLines+'</ul></section><p><strong>Vprašanje za celoto:</strong> Kako lahko '+esc(body.body)+' zavestno povežeš s temi različnimi potrebami, ne da bi eno povezavo povzdignil nad vse druge?</p><small>Sinteza uporablja samo zaznane aspekte znotraj določenih orbov ter dejanske položaje teles, ozvezdij in hiš. Gre za simbolno interpretacijo, ne za napoved dogodkov.</small>';
    mount.querySelectorAll('[data-network-index]').forEach(el=>el.classList.toggle('selected',Number(el.dataset.networkIndex)===networks.indexOf(group)));
    revealDetail();
  };
  mount.__blinkitaAspectSelectionHandler=event=>{
    if(!mount.isConnected){
      document.removeEventListener("blinkita:natal-aspect-selected",mount.__blinkitaAspectSelectionHandler);
      mount.__blinkitaAspectSelectionHandler=null;
      return;
    }
    const {a,b}=event.detail||{};
    if(!a||!b)return;
    const item=result.aspects.find(x=>(x.a.body===a&&x.b.body===b)||(x.a.body===b&&x.b.body===a));
    if(!item)return;
    const key=item.a.body+"|"+item.b.body;
    mount.querySelectorAll(".aspect-cell,.aspect-result").forEach(el=>el.classList.remove("selected"));
    mount.querySelectorAll("[data-aspect-key]").forEach(el=>{
      if(el.dataset.aspectKey===key||el.dataset.aspectKey===item.b.body+"|"+item.a.body)el.classList.add("selected");
    });
    mount.querySelectorAll("[data-aspect-index]").forEach(el=>{
      if(Number(el.dataset.aspectIndex)===result.aspects.indexOf(item))el.classList.add("selected");
    });
    show(item,false);
  };
  document.addEventListener("blinkita:natal-aspect-selected",mount.__blinkitaAspectSelectionHandler);
  mount.querySelectorAll("[data-network-index]").forEach(button=>button.addEventListener("click",event=>{event.preventDefault();event.stopPropagation();const group=networks[Number(event.currentTarget.dataset.networkIndex)];if(group)showNetwork(group);}));
  const selectByKey=key=>{const item=result.aspects.find(x=>x.a.body+"|"+x.b.body===key||x.b.body+"|"+x.a.body===key);if(item)show(item);};
  mount.querySelectorAll("[data-aspect-key]").forEach(button=>button.addEventListener("click",event=>{event.preventDefault();selectByKey(event.currentTarget.dataset.aspectKey);}));
  mount.querySelectorAll("[data-aspect-index]").forEach(button=>button.addEventListener("click",event=>{event.preventDefault();const item=result.aspects[Number(event.currentTarget.dataset.aspectIndex)];if(item)show(item);}));
  return result;
}
