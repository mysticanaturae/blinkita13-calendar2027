# BLINKITA 13 · Osebni zemljevid — razvojni načrt

Status: aktivni razvojni načrt  
Branch: `premium-planetarium`  
Last reviewed: 2026-12-22

Ta dokument je kontrolni seznam za nadaljevanje razvoja. Vse funkcionalnosti ostanejo v razvojni veji, dokler niso izračuni preverjeni in uporabniški predogled preizkušen. Produkcije ne spreminjamo brez izrecne potrditve.

## Temeljno načelo

BLINKITA 13 uporablja 13 astronomskih ozvezdij ekliptike in svoje dejanske meje. Ne smemo jih zamenjati z enakomerno razdeljenimi 12 astrološkimi znamenji. Astronomski položaji, sistem hiš in interpretativna tradicija morajo biti jasno ločene plasti. Noben interpretativni sistem ne sme spreminjati astronomskega izračuna.

## FAZA 0 — Zanesljiva astronomska osnova (PRVA PRIORITETA)

- [ ] Popisati vse trenutno izračunane objekte in formule v `natal-core.js`.
- [ ] Določiti enoten časovni standard (UTC/TT/TDB, kjer je potrebno), koordinatni okvir, geocentrični/topocentrični izračun in precesijo/nutacijo.
- [ ] Izbrati preverjen efemeridni motor po primerjavi natančnosti, zgodovinskega časovnega razpona, velikosti, delovanja v brskalniku/strežniku in licence.
- [ ] Kot neodvisno referenco pripraviti testne primere iz NASA/JPL Horizons.
- [ ] Primerjati Sonce, Luno, Merkur, Venero, Mars, Jupiter, Saturn, Uran, Neptun in Pluton na več datumih, vključno z retrogradnimi postajami in zgodovinskimi rojstnimi datumi.
- [ ] Izmeriti odstopanja v ločnih sekundah/ločnih minutah in shraniti testne fixture podatke.
- [ ] Preveriti hitrost gibanja, retrogradnost, lunine vozle in prehode čez meje ozvezdij.
- [ ] Ohraniti BLINKITA 13 meje ozvezdij kot ločeno, različičeno podatkovno plast.
- [ ] Preveriti Ascendent in lokalni zvezdni čas ločeno od geocentričnih planetarnih položajev.
- [ ] Šele po uspešnih testih zamenjati približni izračun v produkcijski logiki; ohraniti različico starega modela za primerjavo.

### Kandidati za raziskavo

1. **Astronomy Engine** — JavaScript/TypeScript, MIT, deluje v brskalniku in Node.js; projekt navaja približno 1 ločno minuto natančnosti in testiranje proti JPL Horizons/NOVAS. Dober kandidat za hitro lokalno integracijo, vendar moramo njegovo natančnost preveriti na naših datumih in zahtevah.
2. **NASA/JPL Horizons** — referenčni vir za primerjalne efemeride in validacijo; ne predpostavljamo, da je primeren kot edini produkcijski vir za vsak izračun v uporabniškem brskalniku.
3. **Swiss Ephemeris** — zelo zmogljiv kandidat, vendar ima dvojno licenciranje AGPL ali komercialno licenco. Pred uporabo v zaprti oziroma komercialni storitvi je treba sprejeti izrecno licenčno odločitev.

**Odločitev še ni sprejeta.** Ne vključujmo knjižnice, preden preverimo licence, časovne skale, koordinatne sisteme in rezultate na testnih primerih.

## FAZA 1 — Tranziti in osebna časovnica

- [ ] Ponovno povezati tranzitni izračun z validiranim efemeridnim motorjem.
- [ ] Tranzitni položaji skozi 13 ozvezdij in 13 osebnih hiš.
- [ ] Aspekti tranzitnih planetov na natalne planete, Ascendent in MC, kadar je MC definiran.
- [ ] Aplikacijski, eksaktni in separacijski aspekti.
- [ ] Natančen čas prvega, eksaktnega in zadnjega prehoda, tudi pri retrogradnih ponovitvah.
- [ ] Retrogradne postaje in direktne postaje.
- [ ] Časovnica po mesecih in letih z razlago trajanja, vrhunca in ponovitev.
- [ ] Filtri po planetu, hiši, aspektu in življenjskem področju.

## FAZA 2 — Planetarni cikli in lunina plast

- [ ] Povratki in opozicije Saturna, Jupitra, Urana, Neptuna in Plutona.
- [ ] Lunini vozli in cikli, z jasno označeno uporabljeno definicijo vozlov.
- [ ] Mlaji, ščipi, mrki in njihovi stiki z natalnimi točkami.
- [ ] Lunarni povratek in osebna lunina časovnica.

## FAZA 3 — Letne in razvojne tehnike

- [ ] Solarni povratek z izračunom za dejanski trenutek povratka Sonca.
- [ ] Primerjava solarnega povratka z natalno karto.
- [ ] Sekundarne progresije.
- [ ] Solarni lok kot ločena, jasno razložena tehnika.

## FAZA 4 — Klasična in zgodovinska astrologija

Ta plast se raziskuje ločeno od sodobnih tranzitnih tehnik. Vir vsakega pravila mora biti naveden, pravilo pa označeno kot zgodovinska doktrina, ne kot znanstveno dejstvo.

- [ ] Uvoziti in urediti predhodno raziskavo s Codexom, ko bo dostopna.
- [ ] William Lilly: struktura natalne presoje in pravila iz *Christian Astrology*.
- [ ] Presoja otrok: 5. hiša, njen vladar, Luna, Jupiter/Venera, plodnost/neplodnost znamenj in drugi klasični kazalniki; primerjati avtorje in obdobja.
- [ ] Zgodovinske metode presoje spola otroka: dokumentirati konkretna pravila, njihove različice in omejitve. Ne predstavljati jih kot zanesljivo napoved biološkega spola.
- [ ] Poroka, partnerstvo in odnosi.
- [ ] Poklic, poklicanost, status in ugled.
- [ ] Premoženje, prihodki, dolgovi in dediščina.
- [ ] Zdravje, telesna konstitucija in tradicionalna medicinska astrologija — z jasnim opozorilom, da ne gre za diagnozo ali zdravstveni nasvet.
- [ ] Starši, bratje/sestre, otroci, prijatelji, sovražniki, potovanja in tujina.
- [ ] Dolžina življenja in druge zgodovinske tehnike: samo kot zgodovinska raziskava; ne kot osebna napoved smrti.
- [ ] Razlikovati natalno astrologijo, horarno astrologijo, elekcijsko astrologijo in mundano astrologijo. Lillyjeve horarne metode ne prenašati samodejno v natalno karto.
- [ ] Zgraditi izvorno sled: avtor, delo, poglavje/stran, pravilo, pogoji uporabe, nasprotujoče si tradicije in stopnja gotovosti.

## FAZA 5 — Povezana osebna sinteza

- [ ] Povezati natalno osnovo, trenutno nebo, časovnico, cikle in izbrane tradicionalne presoje.
- [ ] Ločiti dolgoročne življenjske teme od kratkotrajnih sprožilcev.
- [ ] Prikazati, kateri kazalniki se medsebojno potrjujejo in kateri si nasprotujejo.
- [ ] Vsako razlago povezati z dejanskimi položaji in pravili, ki so jo ustvarili.
- [ ] Dodati razumljiva vprašanja za osebno refleksijo, brez determinističnih trditev.

## FAZA 6 — Končni osebni zemljevid in izvoz

- [ ] Pregledna navigacija: Rojstni zemljevid · Moje nebo zdaj · Časovnica · Luna · Planetarni cikli · Letni zemljevid · Klasična astrologija · Osebna sinteza.
- [ ] Celovit PDF za tisk A4, z odprtimi razlagami, temnim besedilom in urejeno paginacijo.
- [ ] Preveriti dostopnost, mobilni prikaz, hitrost, zasebnost rojstnih podatkov in pravilno shranjevanje profilov.

## Trenutno stanje

- [x] Osnovna BLINKITA 13 natalna karta in 13 ozvezdij/hiš.
- [x] Prva razvojna različica trenutnih tranzitov in aspektov v veji `premium-planetarium`.
- [x] Opozorilo, da je obstoječi izračun približen.
- [ ] Validacija efemerid in odločitev o novem astronomskem motorju.
- [ ] Preverjanje tranzitnega prikaza v predogledu.
- [ ] Uvoz stare raziskave o Lillyju in drugih klasičnih avtorjih.

## Pomembna varovalka

Predhodna raziskava s Codexom ni nadomeščena s tem načrtom. Ko jo najdemo, jo primerjamo s tem seznamom, ohranimo izvirne vire in popravimo ali razširimo načrt. Ne izmišljamo si, kaj je bilo v raziskavi, če dokumentov nimamo.
