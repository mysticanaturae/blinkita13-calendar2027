/**
 * BLINKITA · Traditional Maya Tzolk'in calculation
 * GMT correlation constant 584283 (Julian Day Number).
 *
 * This module calculates the traditional 13-number / 20-day-name cycle.
 * It deliberately does not use Dreamspell terminology, seals, or formulas.
 * The date input is the Gregorian civil date at the birthplace / viewer's
 * current locale. Birth time is not used to shift the calendar date.
 */
export const GMT_CORRELATION = 584283;

export const TZOLKIN_DAY_NAMES = [
  { name: "Imix", glyph: "imix", meaning: "Začetek, izvor in hranjenje življenja." },
  { name: "Ik’", glyph: "ik", meaning: "Veter, dih, glas in gibanje sporočila." },
  { name: "Akbal", glyph: "akbal", meaning: "Noč, notranji svet, sanje in skrito znanje." },
  { name: "Kan", glyph: "kan", meaning: "Seme, rast, zorenje in življenjska moč." },
  { name: "Chicchan", glyph: "chicchan", meaning: "Kačja življenjska sila, gibanje in prebujanje telesa." },
  { name: "Cimi", glyph: "cimi", meaning: "Prehod, minljivost in obnavljanje življenjskega kroga." },
  { name: "Manik’", glyph: "manik", meaning: "Roka, spretnost, pomoč in dejanje." },
  { name: "Lamat", glyph: "lamat", meaning: "Zvezda, lepota, harmonija in plodnost." },
  { name: "Muluc", glyph: "muluc", meaning: "Voda, darovanje, čustva in očiščenje." },
  { name: "Oc", glyph: "oc", meaning: "Pes, zvestoba, skupnost in spremljanje poti." },
  { name: "Chuen", glyph: "chuen", meaning: "Opica, ustvarjalnost, spretnost in igra." },
  { name: "Eb", glyph: "eb", meaning: "Pot, človeško življenje in skupna usoda." },
  { name: "Ben", glyph: "ben", meaning: "Trst, pokončnost, rast in odgovornost." },
  { name: "Ix", glyph: "ix", meaning: "Jaguar, zemlja, moč in skrivnostna narava." },
  { name: "Men", glyph: "men", meaning: "Orel, pogled z višine in širina obzorja." },
  { name: "Cib", glyph: "cib", meaning: "Modrost prednikov, spomin in odpuščanje." },
  { name: "Caban", glyph: "caban", meaning: "Zemlja, gibanje, zaznavanje in naravni ritem." },
  { name: "Etznab", glyph: "etznab", meaning: "Kremen, jasnost, resnica in razločevanje." },
  { name: "Cauac", glyph: "cauac", meaning: "Nevihta, dež, prenova in skupnost." },
  { name: "Ahau", glyph: "ahau", meaning: "Sonce, svetloba, celovitost in vladarska odgovornost." }
];

export const TZOLKIN_TONES = [
  "Začetek in usmeritev",
  "Polarnost in izziv",
  "Gibanje in povezovanje",
  "Oblika in temelji",
  "Središče in moč",
  "Ravnovesje in organizacija",
  "Uglaševanje in zaznava",
  "Celovitost in skladnost",
  "Uresničevanje in namen",
  "Manifestacija in odgovornost",
  "Sprostitev in preobrazba",
  "Sodelovanje in razrešitev",
  "Zaključek in preseganje"
];

const mod = (value, divisor) => ((value % divisor) + divisor) % divisor;

function parseGregorianDate(date) {
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new TypeError("Datum mora biti v obliki LLLL-MM-DD.");
  }
  const [year, month, day] = date.split("-").map(Number);
  const timestamp = Date.UTC(year, month - 1, day);
  const check = new Date(timestamp);
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) {
    throw new RangeError("Vneseni datum ne obstaja v gregorijanskem koledarju.");
  }
  return { year, month, day, timestamp };
}

export function calculateTzolkin(date) {
  const parsed = parseGregorianDate(date);
  const julianDayNumber = Math.floor(parsed.timestamp / 86400000) + 2440588;
  const elapsedDays = julianDayNumber - GMT_CORRELATION;
  const tone = mod(elapsedDays + 3, 13) + 1;
  const signIndex = mod(elapsedDays + 19, 20);
  const cycleDay = mod(elapsedDays, 260) + 1;
  return {
    date,
    julianDayNumber,
    elapsedDays,
    tone,
    signIndex,
    sign: TZOLKIN_DAY_NAMES[signIndex],
    cycleDay,
    combination: tone + " " + TZOLKIN_DAY_NAMES[signIndex].name
  };
}

/**
 * BLINKITA personal daily overlay, kept distinct from the traditional
 * day-name calculation:
 * - tone = (today tone + birth tone) mod 13, with zero represented as 13
 * - day-name position = (today position + birth position) mod 20
 */
export function calculatePersonalTzolkinEnergy(birthDate, todayDate) {
  const birth = calculateTzolkin(birthDate);
  const today = calculateTzolkin(todayDate);
  const tone = mod(birth.tone + today.tone - 1, 13) + 1;
  const signIndex = mod(birth.signIndex + today.signIndex, 20);
  const sign = TZOLKIN_DAY_NAMES[signIndex];
  let cycleDay = null;
  for (let offset = 0; offset < 260; offset += 1) {
    const candidateTone = mod(offset + 3, 13) + 1;
    const candidateSign = mod(offset + 19, 20);
    if (candidateTone === tone && candidateSign === signIndex) {
      cycleDay = offset + 1;
      break;
    }
  }
  return {
    birth,
    today,
    personal: {
      tone,
      signIndex,
      sign,
      cycleDay,
      combination: tone + " " + sign.name
    }
  };
}

export function localGregorianDate(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return year + "-" + month + "-" + day;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function glyphImage(day, alt) {
  return '<img class="tzolkin-glyph" src="../tzolkin/' + day.glyph + '.png" alt="' +
    escapeHtml(alt) + '" loading="lazy">';
}

function toneImage(tone) {
  return '<img class="tzolkin-tone-glyph" src="../tzolkin/tone-' + tone + '.png" alt="Ton ' +
    tone + '" loading="lazy">';
}

function energyCard(label, energy, description) {
  return '<article class="tzolkin-energy-card"><div class="tzolkin-card-label">' +
    escapeHtml(label) + '</div><div class="tzolkin-card-main">' +
    glyphImage(energy.sign, energy.combination) +
    '<div><div class="tzolkin-combination">' + escapeHtml(energy.combination) +
    '</div><div class="tzolkin-tone-line">' + toneImage(energy.tone) +
    '<span>Ton ' + energy.tone + ' · ' + escapeHtml(TZOLKIN_TONES[energy.tone - 1]) +
    '</span></div></div></div><p>' + escapeHtml(description) + '</p></article>';
}

export function renderTzolkin(container, birthDate, todayDate = localGregorianDate()) {
  if (!container) throw new TypeError("Manjka vsebnik za prikaz Tzolk’ina.");
  const result = calculatePersonalTzolkinEnergy(birthDate, todayDate);
  const { birth, today, personal } = result;
  const birthDescription = birth.sign.meaning + " Ton " + birth.tone + " poudari temo: " +
    TZOLKIN_TONES[birth.tone - 1].toLocaleLowerCase("sl") + ".";
  const personalDescription = "Osebna dnevna kombinacija je izračunana iz rojstnega tona in današnjega tona ter iz položajev obeh dnevnih imen. " +
    "To je dodatna BLINKITA interpretativna plast, ločena od tradicionalnega dnevnega zapisa.";
  container.innerHTML =
    '<div class="tzolkin-intro">Tradicionalni 260-dnevni Tzolk’in · korelacija GMT 584283. ' +
    'Rojstni zapis uporablja lokalni gregorijanski datum rojstva; ura rojstva ne premika koledarskega dne.</div>' +
    '<div class="tzolkin-grid">' +
      energyCard("Tvoj rojstni dan · " + birth.date, birth, birthDescription) +
      energyCard("Današnji Tzolk’in · " + today.date, today, today.sign.meaning) +
      energyCard("Tvoja osebna dnevna energija", personal, personalDescription) +
    '</div>' +
    '<div class="tzolkin-cycle-note">Zaporedni dan v 260-dnevnem ciklu: rojstvo ' +
    birth.cycleDay + '/260 · danes ' + today.cycleDay + '/260 · osebna kombinacija ' +
    personal.cycleDay + '/260.</div>' +
    '<div class="tzolkin-method"><strong>Kako je izračunana osebna kombinacija?</strong>' +
    '<p>Ton: (rojstni ton + današnji ton) mod 13. Položaj dnevnega imena: ' +
    '(rojstni položaj + današnji položaj) mod 20. Ta osebna kombinacija ni predstavljena ' +
    'kot zgodovinski majev­ski koledarski datum.</p></div>';
  return result;
}
