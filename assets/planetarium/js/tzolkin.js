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

// BLINKITA editorial interpretation; not a claim of one universal Maya doctrine.
export const TZOLKIN_DAY_INTERPRETATIONS = [
  { meaning:"Začetek, ki še nima oblike", depth:"Imix odpira prostor za nastanek. Njegova simbolika govori o prvem impulzu, iz katerega se lahko razvije življenje, ideja ali nova smer. Vabi, da prisluhneš temu, kar se šele oblikuje, še preden zahteva ime in načrt.", gift:"Sposobnost sprejeti začetek in ustvariti varen prostor za rast. Izziv je preplavljenost: preveč možnosti, občutkov ali skrbi naenkrat.", question:"Kaj v meni želi dobiti prostor, še preden vem, kaj bo postalo?" },
  { meaning:"Dih, glas in gibanje", depth:"Ik’ povezuje dih, veter, besedo in pretok. Odpira vprašanje, kako se notranja misel premakne v svet: skozi glas, pogovor, ustvarjanje ali spremembo smeri. Beseda lahko odpre prostor, lahko pa ga tudi zapre.", gift:"Jasna komunikacija in sposobnost premakniti zastalo. Izziv je govoriti prehitro, razpršiti pozornost ali zamenjati glasnost za poslušanje.", question:"Katera beseda bi danes prinesla več jasnosti, če bi jo izrekla mirno in iskreno?" },
  { meaning:"Noč, sanje in notranji svet", depth:"Akbal odpira prostor noči, tišine, sanj in tistega, kar še ni razvidno. Vabi k poslušanju notranjih podob in občutkov, ne da bi jih takoj razglasili za dejstva. Nekateri odgovori potrebujejo temo, da jih sploh opazimo.", gift:"Globina, domišljija in stik z notranjim svetom. Izziv je, da strah oblečemo v intuicijo ali se predolgo umikamo pred živim svetom.", question:"Česa še ne razumem, a lahko danes nežno opazujem brez hitenja?" },
  { meaning:"Seme, potencial in zorenje", depth:"Kan predstavlja seme kot podobo možnosti, ki nosi svojo smer rasti. Potencial potrebuje čas, hranila, meje in potrpežljivost. Sprašuje, kaj neguješ in čemu namenjaš svojo življenjsko moč.", gift:"Vztrajnost pri razvoju in občutek za pravi čas. Izziv je siliti rast, nadzorovati vsak korak ali zamenjati potencial za že dosežen rezultat.", question:"Katero seme v svojem življenju zdaj zares negujem?" },
  { meaning:"Telesna moč in življenjski impulz", depth:"Chicchan odpira temo telesne živosti, instinkta in moči, ki jo zaznamo še pred razlago. Vabi, da telo vključimo v odločanje: kako dihamo, kje čutimo napetost in kaj nam sporoča energija. Intenzivnost potrebuje zavestno smer.", gift:"Vitalnost, pogum in stik s telesnimi signali. Izziv je impulzivnost ali prepričanje, da je vsak močan občutek že navodilo za dejanje.", question:"Kaj mi telo sporoča, če mu dam nekaj trenutkov tišine?" },
  { meaning:"Prehod, minljivost in obnova", depth:"Cimi odpira pogled na prehode in dejstvo, da se oblike spreminjajo. Zaključek je lahko prostor žalovanja, hvaležnosti in sprostitve tistega, kar je opravilo svojo vlogo. Simbolika ne napoveduje izgube; pomaga opazovati spremembo brez zanikanja.", gift:"Sposobnost sprejeti prehod in iz izkušnje odnesti modrost. Izziv je oklepanje iz navade ali prehitro rezanje vezi, ki še potrebujejo pogovor.", question:"Kaj je dozorelo do zaključka in kaj želim iz tega odnesti?" },
  { meaning:"Roka, spretnost in dejanje", depth:"Manik’ usmerja pozornost k roki: k spretnosti, delu, pomoči in dejanju, ki nekaj spremeni. Dobra namera dobi obliko skozi konkretno gesto. Sprašuje, ali znaš ponuditi pomoč, ne da bi prevzela odgovornost za vse.", gift:"Praktičnost, zanesljivost in sposobnost prispevati. Izziv je pretirano razdajanje ali prepričanje, da moraš vse popraviti sama.", question:"Katero majhno dejanje bi danes izrazilo to, kar mi je pomembno?" },
  { meaning:"Lepota, skladnost in ustvarjalna plodnost", depth:"Lamat povezuje zvezdno podobo, lepoto, harmonijo in ustvarjalno plodnost. Vabi, da opaziš skladnost v odnosih, naravi in lastnem delu. Lepota ni okras, temveč način, kako nekaj negujemo in mu damo prostor za razcvet.", gift:"Ustvarjalnost, občutek za ravnovesje in sposobnost povezovati. Izziv je lovljenje popolnosti ali odvisnost od zunanjega odobravanja.", question:"Kje lahko ustvarim več skladnosti, ne da bi zahtevala popolnost?" },
  { meaning:"Voda, čustva in darovanje", depth:"Muluc odpira simboliko vode, čustvenega pretoka, darovanja in očiščenja. Vabi, da občutke prepoznamo in jim dovolimo gibanje, ne da bi jih morali takoj razložiti. Darovanje postane zdravo, ko vključuje tudi spoštovanje lastnih meja.", gift:"Čustvena iskrenost, sočutje in sposobnost obnoviti pretok. Izziv je utapljanje v občutkih ali dajanje iz krivde in pričakovanja povračila.", question:"Kaj čutim in kaj bi mi pomagalo, da ta občutek steče skozi mene?" },
  { meaning:"Zvestoba, spremljanje in skupnost", depth:"Oc govori o zvestobi, spremljanju in odnosih, v katerih si ljudje stojijo ob strani. Vabi k vprašanju, komu in čemu namenjaš svojo zvestobo. Pristna pripadnost ne zahteva, da izgubiš svoj glas ali meje.", gift:"Srčnost, zanesljivost in sposobnost graditi zaupanje. Izziv je ostajati v odnosu samo iz navade ali zamenjati zvestobo s samoodpovedjo.", question:"Kje moja zvestoba podpira življenje in kje potrebuje bolj zdravo mejo?" },
  { meaning:"Igra, ustvarjalnost in spretnost", depth:"Chuen prinaša podobo ustvarjalca, rokodelca in igrivega raziskovalca. Učenje ni vedno ravna črta; nova rešitev se pogosto pojavi, ko dovolimo poskus, napako in humor. Igra je lahko resna oblika raziskovanja.", gift:"Domišljija, prilagodljivost in sposobnost povezati nepričakovane stvari. Izziv je razpršenost ali uporaba šale, da se izogneš pomembnemu pogovoru.", question:"Kaj bi ustvarila, če bi si dovolila poskusiti brez zahteve po popolnem rezultatu?" },
  { meaning:"Pot, človeško življenje in izbira", depth:"Eb predstavlja pot kot podobo človeškega življenja, njegovih srečanj in odločitev. Vabi, da opaziš, po kateri poti dejansko hodiš, ne samo o kateri govoriš. Vsakdanji koraki imajo težo, tudi kadar niso spektakularni.", gift:"Vztrajanje na poti in občutek za skupno dobro. Izziv je nositi tuja bremena ali pozabiti, da tudi tvoja pot potrebuje skrb.", question:"Kateri naslednji korak je res moj in ne zgolj pričakovanje drugih?" },
  { meaning:"Trst, pokončnost in odgovornost", depth:"Ben simbolno povezuje rast, pokončnost in odgovornost. Vabi k drži, ki zna ostati trdna, ne da bi postala toga. Avtoriteta se pokaže v tem, kako ravnaš z močjo, ki jo imaš, in kako ustvarjaš prostor za rast drugih.", gift:"Integriteta, zaščitniška drža in sposobnost prevzeti odgovornost. Izziv je togost, moraliziranje ali zahteva, da se drugi razvijajo po tvojem načrtu.", question:"Kje potrebujem pokončno držo in kje več prožnosti?" },
  { meaning:"Jaguar, zemlja in skrita moč", depth:"Ix odpira simboliko jaguarja, zemlje, narave in moči, ki ne potrebuje stalnega dokazovanja. Vabi k spoštovanju notranjega prostora, intuicije in povezanosti z živim okoljem. Tišina je lahko izraz zbranosti, ne odsotnosti.", gift:"Samostojnost, občutek za naravne ritme in tiha odločnost. Izziv je zapiranje vase, nezaupanje ali uporaba skrivnosti kot načina nadzora.", question:"Kje lahko zaupam svoji notranji moči, ne da bi jo morala dokazovati?" },
  { meaning:"Orel, širina in pogled od zgoraj", depth:"Men predstavlja pogled z višine: sposobnost videti širšo sliko, povezave in smer, ki je iz neposredne bližine ne opazimo. Vabi, da se odmakneš od podrobnosti in preveriš, ali tvoje odločitve služijo večji celoti.", gift:"Vizija, strateški pogled in sposobnost prepoznati vzorce. Izziv je odmaknjenost, vzvišenost ali spregledati človeka, ki stoji tik ob tebi.", question:"Kaj bi se spremenilo, če bi na svojo situacijo pogledala z večje razdalje?" },
  { meaning:"Spomin prednikov, modrost in odpuščanje", depth:"Cib odpira temo spomina, učenja iz preteklosti in modrosti, ki se oblikuje skozi izkušnjo. Vabi k spoštovanju predhodnih generacij in razločevanju, kaj je vredno ohraniti ter česa ni treba ponavljati. Odpuščanje ne izbriše zgodovine.", gift:"Zrelost, sposobnost učenja in širši pogled na človeško izkušnjo. Izziv je obtičati v starih sodbah ali nositi zgodbe, ki niso več tvoje.", question:"Katero izkušnjo lahko danes razumem z več modrosti in manj obsojanja?" },
  { meaning:"Zemlja, gibanje in naravni ritem", depth:"Caban povezuje zemljo, gibanje, zaznavanje in ritem. Vabi, da opaziš, kako se spremembe dogajajo v telesu, okolju in skupnosti. Prizemljenost ne pomeni mirovanja; pomeni, da veš, na čem stojiš, ko se svet premika.", gift:"Občutek za čas, prilagodljivost in povezanost z okoljem. Izziv je nemir, pretirano analiziranje ali ignoriranje meja telesa in narave.", question:"Kateri ritem me podpira in kateri me že izčrpava?" },
  { meaning:"Kremen, jasnost in razločevanje", depth:"Etznab predstavlja ostro jasnost, resnico in sposobnost razlikovati med bistvenim in navideznim. Vabi, da pogledamo dejstva brez olepševanja, vendar tudi brez nepotrebne krutosti. Jasnost je najbolj uporabna, ko odpira možnost odgovorne izbire.", gift:"Iskrenost, natančnost in pogum poimenovati stvari. Izziv je rezkost, kritiziranje ali uporaba resnice kot orožja.", question:"Kaj moram jasno videti in kako lahko to povem brez poniževanja?" },
  { meaning:"Nevihta, dež in prenova", depth:"Cauac nosi podobo nevihte, dežja in prenove. Vabi k opazovanju trenutkov, ko se napetost sprosti in star način delovanja izgubi moč. Sprememba je lahko intenzivna, zato potrebuje tudi čas za umiritev in obnovo.", gift:"Sposobnost očistiti zastalo in zbrati ljudi okoli skupne obnove. Izziv je ustvarjati dramatičnost ali podirati več, kot je potrebno.", question:"Kaj se želi sprostiti in kaj potrebuje nego po spremembi?" },
  { meaning:"Sonce, svetloba in celovitost", depth:"Ahau simbolno osvetljuje celovitost, jasnost in odgovornost, ki pride z zavedanjem. Svetloba ni samo vidnost; pomeni tudi pripravljenost pogledati svoje ravnanje. Vabi, da svojo moč uporabiš tako, da podpira življenje in ne zasenči drugih.", gift:"Velikodušnost, jasna prisotnost in sposobnost povezati širšo sliko. Izziv je potreba po središču pozornosti ali prepričanje, da lastna resnica velja za vse.", question:"Kako lahko danes uporabim svojo svetlobo, ne da bi zasenčila svetlobo drugih?" }
];

export const TZOLKIN_TONE_INTERPRETATIONS = [
  { title:"Začetek in usmeritev", depth:"Prvi ton zbere namen in odpre smer. Pomaga poimenovati, kaj želiš začeti, še preden se pojavijo vsi odgovori. Njegova moč je v jasnem prvem koraku.", challenge:"Prehitevanje, pričakovanje gotovosti ali začetek iz nemira.", question:"Kaj je moj resnični namen in kateri prvi korak mu ustreza?" },
  { title:"Polarnost in izziv", depth:"Drugi ton prinese razliko, napetost ali dve strani izkušnje. Nasprotja lahko pokažejo, kaj je treba razumeti, povezati ali razmejiti. Napetost postane uporabna, ko jo opazujemo brez potrebe po takojšnji zmagi.", challenge:"Delitev sveta na zmagovalce in poražence ali doživljanje vsake razlike kot grožnje.", question:"Kateri dve plati situacije moram najprej zares slišati?" },
  { title:"Gibanje in povezovanje", depth:"Tretji ton požene namen v gibanje. Povezuje ljudi, ideje in prve poskuse ter pokaže, kaj se zgodi, ko se odločitev sreča z resničnim življenjem.", challenge:"Razpršenost, preveč začetih stvari in premalo prisotnosti pri vsaki.", question:"Kaj lahko danes premaknem z enim konkretnim dejanjem?" },
  { title:"Oblika in temelji", depth:"Četrti ton daje zamisli obliko, okvir in strukturo. Pomaga določiti meje, korake in pogoje, ki omogočijo, da nekaj zdrži tudi po začetnem navdušenju.", challenge:"Togost, pretirano načrtovanje ali zapiranje možnosti, še preden jih raziščeš.", question:"Kakšna struktura mi daje oporo, ne da bi me omejila?" },
  { title:"Središče in moč", depth:"Peti ton usmeri pozornost k virom, podpori in notranjemu središču. Sprašuje, kaj imaš na voljo in kako lahko to uporabiš odgovorno.", challenge:"Nadzor, kopičenje moči ali prepričanje, da moraš vse držati v svojih rokah.", question:"Kateri vir že imam in kako ga lahko uporabim modro?" },
  { title:"Ravnovesje in organizacija", depth:"Šesti ton išče ritem, razporeditev in ravnovesje med različnimi nalogami. Pomaga prepoznati, kje je treba nekaj poenostaviti, da lahko energija teče bolj enakomerno.", challenge:"Perfekcionizem, rutina brez živosti ali nenehno popravljanje podrobnosti.", question:"Kaj lahko uredim, da bo moje življenje bolj pretočno?" },
  { title:"Uglaševanje in zaznava", depth:"Sedmi ton vabi k poslušanju, uglaševanju in opazovanju signalov. Je prostor med namero in dejanjem, kjer preveriš, ali si še v stiku s tem, kar je pomembno.", challenge:"Čakanje na popoln znak, pasivnost ali pretirano prilagajanje okolici.", question:"Kaj zaznavam, ko za trenutek ne poskušam ničesar popraviti?" },
  { title:"Celovitost in skladnost", depth:"Osmi ton preverja skladnost med vrednotami, besedami in dejanji. Povezuje posamezne dele v bolj celovito sliko in vabi k odgovornosti za lastne izbire.", challenge:"Samopravičnost, moraliziranje ali zahteva, da morajo vsi delovati po istem merilu.", question:"Ali moje današnje dejanje odraža to, kar govorim, da mi je pomembno?" },
  { title:"Uresničevanje in namen", depth:"Deveti ton poglobi namen in pomaga zbrati pozornost na tistem, kar želi dozoreti. Vabi k vztrajnosti, ki zna ostati prilagodljiva in se ne izgubi v lovu na rezultat.", challenge:"Obsedenost s ciljem, izgorevanje ali merjenje lastne vrednosti samo po dosežkih.", question:"Čemu želim nameniti svojo zbranost in zakaj?" },
  { title:"Manifestacija in odgovornost", depth:"Deseti ton se posveti temu, kar postaja vidno in oprijemljivo. Ideja se sreča z izvedbo, posledicami in odgovornostjo. Pomembno je preveriti, ali rezultat res izraža prvotni namen.", challenge:"Nadzor nad drugimi, navezanost na zunanji uspeh ali olepševanje rezultatov.", question:"Kaj sem dejansko ustvarila in kakšno odgovornost prinaša?" },
  { title:"Sprostitev in preobrazba", depth:"Enajsti ton odpira prostor za sprostitev, razvezovanje in spremembo oblike. Pomaga prepoznati, kaj ovira nadaljevanje in kaj lahko odložiš, da se sprosti nova možnost.", challenge:"Rušenje iz impulza, upor proti vsaki strukturi ali zamenjava svobode za beg.", question:"Česa se lahko osvobodim, ne da bi zavrgla tudi tisto, kar me podpira?" },
  { title:"Sodelovanje in razrešitev", depth:"Dvanajsti ton povezuje izkušnje, sodelovanje in razumevanje različnih pogledov. Spodbuja skupno učenje in iskanje rešitve, ki upošteva več kot eno perspektivo.", challenge:"Odvisnost od potrditve, razprava brez odločitve ali prelaganje odgovornosti na skupino.", question:"Katero spoznanje postane jasnejše, ko vključim še drug pogled?" },
  { title:"Zaključek in preseganje", depth:"Trinajsti ton zaokroži cikel in povabi, da prepoznano preneseš naprej. Zaključek ni izbris poti, temveč sposobnost vzeti bistveno s seboj in pustiti, da se odpre nov prostor.", challenge:"Neskončno podaljševanje zaključka ali občutek, da mora biti vse dokončano, preden smeš nadaljevati.", question:"Kaj je dozorelo in kaj želim odnesti v naslednji cikel?" }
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
  const signIndex = TZOLKIN_DAY_NAMES.findIndex(day => day.glyph === energy.sign.glyph);
  const signInsight = TZOLKIN_DAY_INTERPRETATIONS[signIndex];
  const toneInsight = TZOLKIN_TONE_INTERPRETATIONS[energy.tone - 1];
  return '<article class="tzolkin-energy-card"><div class="tzolkin-card-label">' +
    escapeHtml(label) + '</div><div class="tzolkin-card-main">' +
    glyphImage(energy.sign, energy.combination) +
    '<div><div class="tzolkin-combination">' + escapeHtml(energy.combination) +
    '</div><div class="tzolkin-tone-line">' + toneImage(energy.tone) +
    '<span>Ton ' + energy.tone + ' · ' + escapeHtml(TZOLKIN_TONES[energy.tone - 1]) +
    '</span></div></div></div><p>' + escapeHtml(description) + '</p>' +
    '<div class="tzolkin-insight"><strong>' + escapeHtml(signInsight.meaning) + '</strong><p>' +
    escapeHtml(signInsight.depth) + '</p><small>Dar: ' + escapeHtml(signInsight.gift) +
    '</small><small>Vprašanje: ' + escapeHtml(signInsight.question) + '</small></div>' +
    '<div class="tzolkin-insight tzolkin-tone-insight"><strong>' + escapeHtml(toneInsight.title) +
    '</strong><p>' + escapeHtml(toneInsight.depth) + '</p><small>Izziv: ' +
    escapeHtml(toneInsight.challenge) + '</small><small>Vprašanje: ' +
    escapeHtml(toneInsight.question) + '</small></div></article>';
}

function renderInterpretationLibrary() {
  const dayCards = TZOLKIN_DAY_NAMES.map((day, index) => {
    const insight = TZOLKIN_DAY_INTERPRETATIONS[index];
    return '<article class="tzolkin-reference-card"><div class="tzolkin-reference-title">' +
      '<img src="../tzolkin/' + day.glyph + '.png" alt="" loading="lazy"><div><strong>' +
      escapeHtml(day.name) + '</strong><span>' + escapeHtml(insight.meaning) +
      '</span></div></div><p>' + escapeHtml(insight.depth) + '</p><small>Dar: ' +
      escapeHtml(insight.gift) + '</small><small>Vprašanje: ' +
      escapeHtml(insight.question) + '</small></article>';
  }).join("");
  const toneCards = TZOLKIN_TONES.map((tone, index) => {
    const insight = TZOLKIN_TONE_INTERPRETATIONS[index];
    return '<article class="tzolkin-reference-card"><div class="tzolkin-reference-title">' +
      '<img src="../tzolkin/tone-' + (index + 1) + '.png" alt="" loading="lazy"><div><strong>' +
      (index + 1) + ' · ' + escapeHtml(tone) + '</strong><span>' +
      escapeHtml(insight.title) + '</span></div></div><p>' +
      escapeHtml(insight.depth) + '</p><small>Izziv: ' +
      escapeHtml(insight.challenge) + '</small><small>Vprašanje: ' +
      escapeHtml(insight.question) + '</small></article>';
  }).join("");
  return '<section class="tzolkin-library"><div class="tzolkin-library-intro"><strong>Raziskovalnik Tzolk’ina</strong>' +
    '<p>Spodnje razlage so interpretativna plast BLINKITA. Majevske skupnosti imajo različne jezike, zgodovine in žive tradicije; teh 33 zapisov ne predstavljamo kot eno samo univerzalno ali izvorno razlago vseh majevskih ljudstev.</p>' +
    '<p>V kombinaciji dnevno ime opisuje simbolno pokrajino, ton pa način, kako se ta pokrajina izraža in premika.</p></div>' +
    '<details><summary>20 dnevnih imen · razširjene razlage</summary><div class="tzolkin-reference-grid">' +
    dayCards + '</div></details><details><summary>13 tonov · razširjene razlage</summary><div class="tzolkin-reference-grid">' +
    toneCards + '</div></details></section>';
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
    'kot zgodovinski majev­ski koledarski datum.</p></div>' +
    renderInterpretationLibrary();
  return result;
}
