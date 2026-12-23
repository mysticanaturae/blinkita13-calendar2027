# BLINKITA 13 · Astronomska validacija — tehnični pregled

Status: začetni pregled kode; meritve proti JPL še niso izvedene  
Pregledana veja: `premium-planetarium`  
Pregledana datoteka: `assets/planetarium/js/natal-core.js`

## Kaj trenutni motor izračunava

- Sonce in planete Merkur, Venera, Mars, Jupiter, Saturn, Uran, Neptun ter Pluton.
- Luno z analitičnim približkom.
- Ascendent iz lokalnega zvezdnega časa in presečišča ekliptike z vzhodnim horizontom.
- Dolžine razvršča po 13 BLINKITA ozvezdjih in iz Ascendenta sestavi osebno zaporedje 13 hiš.
- Retrogradnost oceni iz spremembe položaja med izračunom en dan pred in en dan po izbranem času.

## Tehnične omejitve, ki jih moramo odpraviti ali jasno opredeliti

1. **Približna efemerida:** orbitalni elementi in analitične formule niso nadomestilo za validiran numerični efemerid.
2. **Luna:** trenutna lunina formula je približek; za natančne lunine faze, mrke in tesne aspekte uporabimo validiran vir.
3. **Hitrost planetov:** trenutni `dailyMotionDeg` je centralna ocena iz dveh položajev, oddaljenih po en dan. To ni natančen trenutni odvod in ne določa zanesljivo časa postaje.
4. **Lunina vozla:** v trenutnem izhodu ni severnega in južnega vozla; treba bo izbrati true ali mean node in to dosledno označiti.
5. **MC in osi:** trenutni izhod vsebuje Ascendent, ne pa ločeno izračunanega MC/Descendenta/IC za aspektne presoje.
6. **Časovni pas in DST:** rojstni čas je predhodno razrešen prek časovnega pasu. Pri časovnih razlikah okoli sprememb DST moramo preveriti, da se lokalni čas ne premika z nespremenjenim UTC odmikom.
7. **Koordinatni sistem:** pred primerjavo moramo uskladiti geocentrični/topocentrični položaj, geometrijski/apparent položaj, ekliptiko epohe in precesijo/nutacijo. Različnih definicij ne smemo primerjati kot da so iste.
8. **13 ozvezdij:** astronomski efemerid poda ekliptično dolžino; BLINKITA jo nato razvrsti po svoji različičeni tabeli meja. Meje ozvezdij ostanejo ločena plast in niso del efemeridnega motorja.
9. **13 hiš:** trenutni sistem hiš je BLINKITA zaporedje 13 ozvezdij od Ascendenta. Klasične hiše Lillyja ali drugih avtorjev so drugačen interpretativni sistem; ne smemo ju enačiti.

## Predlagani postopek validacije

1. Ustvariti fiksne testne datume in čase: sodobni datum, leto 2027, več zgodovinskih rojstnih datumov ter datume blizu retrogradnih postaj.
2. Za vsako telo pridobiti geocentrično ekliptično dolžino iz JPL Horizons z jasno določenim referenčnim okvirjem in časovno skalo.
3. Izračunati položaje z obstoječim motorjem in kandidati za zamenjavo.
4. Primerjati krožno kotno razliko in zapisati največje, povprečno ter srednje odstopanje.
5. Posebej preveriti Luno, Merkur, zunanje planete, Pluton, retrogradne postaje in prehode čez vsako mejo ozvezdij.
6. Dodati avtomatizirane teste, da prihodnje spremembe ne poslabšajo potrjene natančnosti.
7. Šele nato sprejeti odločitev o zamenjavi motorja.

## Kandidati

- **Astronomy Engine**: MIT; JavaScript/TypeScript; deluje v brskalniku in Node.js; projekt navaja natančnost približno ±1 ločne minute ter testiranje proti JPL Horizons/NOVAS. Kandidat za prvo prototipno primerjavo.
- **JPL Horizons**: referenčni vir za neodvisno validacijo. API omogoča prilagodljive efemeride, vendar je treba upoštevati časovne skale, referenčne ravnine, geocentrični center in morebitne prekinitve storitve.
- **Swiss Ephemeris**: zelo zmogljiv kandidat; pred vključitvijo je obvezna odločitev med AGPL in komercialno licenco. AGPL lahko vpliva na licenciranje celotnega distribuiranega projekta.

## Ne spreminjaj brez validacije

Ne odstranjuj starega modela in ne prepisuj rojstnih izračunov, dokler testni primeri ne dokažejo, da novi motor ohrani pravilno pretvorbo koordinat in BLINKITA meje ozvezdij. Stari in novi rezultat morata biti primerljiva med prehodnim obdobjem.
