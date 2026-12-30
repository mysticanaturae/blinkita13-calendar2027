/**
 * BLINKITA 13 · Classical Astrology reference layer
 *
 * Historical reference only: traditional seven-planet dignities are defined
 * in the classical tropical twelve-sign framework. This module does NOT
 * change BLINKITA 13 boundaries, houses, or planetary positions, and does
 * not assign classical rulerships to the thirteenth constellation.
 *
 * Initial scope: domicile, detriment, exaltation, fall, and reception.
 * Triplicity, Egyptian terms, Chaldean faces, sect, lots, and time-lord
 * techniques are intentionally deferred until their source conventions
 * and required astronomical inputs are explicitly implemented and tested.
 */
const SIGNS = [
  "Aries","Taurus","Gemini","Cancer","Leo","Virgo",
  "Libra","Scorpio","Sagittarius","Capricorn","Aquarius","Pisces"
];
const SIGN_SL = {
  Aries:"Oven",Taurus:"Bik",Gemini:"Dvojčka",Cancer:"Rak",Leo:"Lev",Virgo:"Devica",
  Libra:"Tehtnica",Scorpio:"Škorpijon",Sagittarius:"Strelec",Capricorn:"Kozorog",
  Aquarius:"Vodnar",Pisces:"Ribi"
};
const DOMICILE = {
  Sun:["Leo"],Moon:["Cancer"],Mercury:["Gemini","Virgo"],Venus:["Taurus","Libra"],
  Mars:["Aries","Scorpio"],Jupiter:["Sagittarius","Pisces"],Saturn:["Capricorn","Aquarius"]
};
const EXALTATION = {
  Sun:{sign:"Aries",degree:19},Moon:{sign:"Taurus",degree:3},
  Mercury:{sign:"Virgo",degree:15},Venus:{sign:"Pisces",degree:27},
  Mars:{sign:"Capricorn",degree:28},Jupiter:{sign:"Cancer",degree:15},
  Saturn:{sign:"Libra",degree:21}
};
const BODY_KEY = {
  Sonce:"Sun",Luna:"Moon",Merkur:"Mercury",Venera:"Venus",
  Mars:"Mars",Jupiter:"Jupiter",Saturn:"Saturn"
};
const BODY_SL = {
  Sun:"Sonce",Moon:"Luna",Mercury:"Merkur",Venus:"Venera",
  Mars:"Mars",Jupiter:"Jupiter",Saturn:"Saturn"
};
const norm = n => ((n % 360) + 360) % 360;

export function classicalSignForLongitude(longitude) {
  if (!Number.isFinite(longitude)) return null;
  const index = Math.floor(norm(longitude) / 30);
  const sign = SIGNS[index];
  return { sign, signSl: SIGN_SL[sign], degree: norm(longitude) - index * 30, index };
}
function dignityFor(body, signInfo) {
  const key = BODY_KEY[body];
  if (!key || !signInfo) return null;
  const domiciles = DOMICILE[key] || [];
  const exaltation = EXALTATION[key];
  const detrimentSigns = domiciles.map((_,i) => {
    const rulerSign = domiciles[i];
    return SIGNS[(SIGNS.indexOf(rulerSign) + 6) % 12];
  });
  const fallSign = exaltation ? SIGNS[(SIGNS.indexOf(exaltation.sign) + 6) % 12] : null;
  const labels = [];
  if (domiciles.includes(signInfo.sign)) labels.push("Domicil");
  if (exaltation?.sign === signInfo.sign) labels.push("Eksaltacija");
  if (detrimentSigns.includes(signInfo.sign)) labels.push("Izgon");
  if (fallSign === signInfo.sign) labels.push("Padec");
  let exactExaltation = false;
  if (exaltation?.sign === signInfo.sign) {
    exactExaltation = Math.abs(signInfo.degree - exaltation.degree) < 1e-9;
  }
  return {
    labels,
    primary: labels[0] || "Brez osnovnega dostojanstva",
    exaltationDegree: exaltation?.sign === signInfo.sign ? exaltation.degree : null,
    exactExaltationDegree: exactExaltation
  };
}
function domicileRuler(sign) {
  return Object.entries(DOMICILE).find(([, signs]) => signs.includes(sign))?.[0] || null;
}
export function calculateClassicalReference(chart) {
  if (!chart || !Array.isArray(chart.positions)) {
    throw new Error("Za klasično primerjavo potrebujemo veljaven rojstni zemljevid.");
  }
  const placements = chart.positions
    .filter(p => BODY_KEY[p.body] && Number.isFinite(p.eclipticLongitude))
    .map(p => {
      const sign = classicalSignForLongitude(p.eclipticLongitude);
      const dignity = dignityFor(p.body, sign);
      return {
        body:p.body,
        classicalPlanet:BODY_KEY[p.body],
        sign:sign.sign,
        signSl:sign.signSl,
        degree:sign.degree,
        domicileRuler:domicileRuler(sign.sign),
        dignity:dignity.primary,
        dignities:dignity.labels,
        exaltationDegree:dignity.exaltationDegree,
        retrograde:!!p.retrograde
      };
    });
  const receptions = [];
  // Reception is based on the domicile ruler of the sign occupied by each
  // planet. A mutual reception exists when each occupies the other's domicile.
  for (let i=0;i<placements.length;i++) {
    for (let j=i+1;j<placements.length;j++) {
      const a=placements[i],b=placements[j];
      const aReceivesB = a.domicileRuler === b.classicalPlanet;
      const bReceivesA = b.domicileRuler === a.classicalPlanet;
      if (aReceivesB || bReceivesA) {
        receptions.push({
          planetA:a.body,planetB:b.body,
          type:aReceivesB && bReceivesA ? "Vzajemna recepcija" : "Enostranska recepcija",
          aInDomicileOfB:aReceivesB,bInDomicileOfA:bReceivesA
        });
      }
    }
  }
  return {
    framework:"Traditional tropical twelve-sign reference",
    scope:"Seven classical planets; domicile, detriment, exaltation, fall, and domicile-based reception.",
    placements,
    receptions,
    notes:[
      "Klasična dostojanstva so prikazana kot zgodovinska referenca, izračunana po tradicionalnih dvanajstih znamenjih.",
      "Ta referenca ne spreminja astronomskih ozvezdij, znamenj ali 13 hiš BLINKITA 13.",
      "Vladarstva niso prenesena na Ophiuchus ali na trinajsti sistem.",
      "To je prva, omejena implementacija. Triplicitete, termine, obraze, sektno pripadnost in časovne tehnike je treba dodati ločeno, z navedbo izbrane zgodovinske šole."
    ]
  };
}
