/**
 * BLINKITA 13 · shared natal aspect definitions
 * One source of truth for aspect angles, orbs and interpretation text.
 * The natal wheel may additionally show aspects to chart axes and nodes;
 * the 11-body matrix is intentionally limited to the eleven core bodies.
 */
export const NATAL_ASPECTS = [
  { name:"Konjunkcija", angle:0, orb:8 },
  { name:"Sekstil", angle:60, orb:5 },
  { name:"Kvadrat", angle:90, orb:7 },
  { name:"Trigon", angle:120, orb:7 },
  { name:"Opozicija", angle:180, orb:8 }
];

export const ASPECT_ORB_BOUNDARY_EPSILON_DEG = 1e-9;

export function findNearestNatalAspect(angle) {
  if (!Number.isFinite(angle) || angle < 0 || angle > 180) return null;
  return NATAL_ASPECTS
    .map(aspect => ({...aspect, deviation:Math.abs(angle-aspect.angle)}))
    .filter(aspect => aspect.deviation <= aspect.orb + ASPECT_ORB_BOUNDARY_EPSILON_DEG)
    .sort((a,b) => a.deviation-b.deviation)[0] || null;
}

export const NATAL_ASPECT_MEANINGS = {
  Konjunkcija:{intro:"Dve planetarni načeli se srečata na istem mestu in delujeta kot ena okrepljena tema.",gift:"Močna osredotočenost in možnost, da obe načeli zavestno združiš.",challenge:"Njuna energija se lahko zlije tako močno, da težje ločiš, kaj v resnici potrebuje vsako od njiju.",question:"Kako lahko obe načeli uporabljaš zavestno, ne da bi eno preglasilo drugo?"},
  Sekstil:{intro:"Med planetarnima načeloma je odprt prostor za sodelovanje. Priložnost se pokaže, ko jo dejavno uporabiš.",gift:"Učenje, sodelovanje in spretnost povezovanja različnih sposobnosti.",challenge:"Možnost lahko ostane neizkoriščena, če čakaš, da se bo vse zgodilo samo od sebe.",question:"Kateri majhen korak bi tej povezavi dal konkreten izraz?"},
  Kvadrat:{intro:"Dve planetarni načeli zahtevata različni stvari. Napetost te spodbuja, da poiščeš bolj zrelo rešitev.",gift:"Motivacija za razvoj, odločnost in sposobnost premakniti zastale vzorce.",challenge:"Notranji pritisk se lahko izrazi kot naglica, frustracija ali občutek, da moraš izbrati samo eno stran.",question:"Kako lahko napetost spremeniš v dejanje, ki upošteva obe potrebi?"},
  Trigon:{intro:"Planetarni načeli se podpirata in pogosto sodelujeta naravno, z manj notranjega trenja.",gift:"Pretok, talent in občutek, da določene sposobnosti uporabljaš skoraj samoumevno.",challenge:"Kar pride zlahka, lahko jemlješ za samoumevno in tega ne razviješ do polnega potenciala.",question:"Katero naravno sposobnost lahko zavestno razviješ in deliš?"},
  Opozicija:{intro:"Dve planetarni načeli stojita nasproti in osvetljujeta različni potrebi, ki iščeta ravnovesje.",gift:"Sposobnost videti obe strani, se učiti skozi odnose in ustvariti širšo perspektivo.",challenge:"Lahko nihaš med skrajnostma ali eno od potreb pripisuješ drugim.",question:"Kako lahko obema stranema priznaš prostor, ne da bi se razcepila med njima?"}
};
