# BLINKITA 13 · Astronomska validacija — tehnični pregled

Status: prvi primerjalni preizkus proti JPL uspešno zaključen; širša validacija še poteka  
Pregledana veja: `planetarium-before-paypal-rebuild`  
Pregledana datoteka: `assets/planetarium/js/natal-core.js`

## Metodološka posodobitev: fiksni J2000 (2026-12-24)

Od te posodobitve se položaji v osebnem zemljevidu razvrščajo v fiksnem srednjem ekliptičnem okviru J2000. Prejšnji približni popravek samo ekliptične dolžine je odstranjen. Planetarne analitične koordinate in JPL Horizons koordinate se uporabljajo neposredno v J2000; tudi 13 lastnih mej BLINKITA je fiksnih v istem okviru.

Lokalni koti se izračunajo na srednji ekliptiki datuma in pretvorijo v J2000 s tridimenzionalno inverzno precesijsko rotacijo IAU 1976. Nutacija ni vključena. IAU 88 ozvezdij se še naprej določa ločeno iz J2000 dolžine in širine po uradnih mejah B1875.

Pomembna omejitev validacije: precesijska matrika IAU 1976 je zdaj dodatno preverjena z neodvisnim referenčnim testnim vektorjem ERFA/SOFA (`eraPmat76`) pri JD 2450124.4999. To potrjuje predznake, vrstni red rotacij in ohranitev ekliptične širine v eni neodvisni kontrolni točki. Lokalni kotni referenčni izračun še vedno neodvisno preverja presečišče horizonta in meridiana, vendar uporablja isto precesijsko transformacijo; zato celotna veriga izračuna lokalnih kotov še ni neodvisno potrjena. Nutacija ni vključena.

Zgodovinske tabele in primerjave, zapisane pred to posodobitvijo, opisujejo predhodno različico modela. Ne uporabljaj jih kot dokaz natančnosti nove pretvorbe lokalnih kotov.

## Neodvisna kontrola precesijske matrike (IAU 1976)

Pretvorba ekliptike datuma v fiksni J2000 je preverjena proti neodvisnemu referenčnemu primeru ERFA/SOFA `eraPmat76` pri JD 2450124.4999. Test uporabi objavljeno referenčno matriko ERFA in njeno transponirano delovanje na vektor v srednji ekliptiki datuma; primerja tako J2000 dolžino kot širino. To posebej preverja smer rotacije in tridimenzionalni učinek, ki ga enodimenzionalni popravek dolžine ne more ohraniti.

Koda uporablja analitične Eulerjeve kote IAU 1976, ne pa izvorne kode ERFA. Srednja poševnost ekliptike je izračunana s polinomom IAU 1976: 84381.448″ − 46.8150″T − 0.00059″T² + 0.001813″T³. Nutacija ostaja izključena.

## IAU Delporte B1875 precesija

Pretvorba J2000 ekvatorialnih koordinat v B1875 za klasifikacijo po mejah Delporte uporablja IAU 1976 precesijo do natančnega Besselovega epoha B1875.0 (JD 2405889.25855), ne približka −1.25 julijanskega stoletja. Dodan je ločen testni vektor, primerjan z matriko ERFA/SOFA `eraPmat76` pri istem epohu. Vhod iz ekliptike J2000 uporablja polno srednjo poševnost J2000 (84381.448 ločnih sekund).

## Kaj trenutni motor izračunava

- Sonce in planete Merkur, Venera, Mars, Jupiter, Saturn, Uran, Neptun ter Pluton.
- Luno z analitičnim približkom.
- Ascendent in Descendent iz lokalnega zvezdnega časa ter presečišča ekliptike z vzhodnim/zahodnim horizontom; MC in IC iz lokalnega meridiana.
- Dolžine razvršča po 13 BLINKITA ozvezdjih in iz Ascendenta sestavi osebno zaporedje 13 hiš.
- Retrogradnost oceni iz spremembe položaja med izračunom en dan pred in en dan po izbranem času.

## Tehnične omejitve, ki jih moramo odpraviti ali jasno opredeliti

1. **Približna efemerida:** orbitalni elementi in analitične formule niso nadomestilo za validiran numerični efemerid.
2. **Luna:** trenutna lunina formula je približek; za natančne lunine faze, mrke in tesne aspekte uporabimo validiran vir.
3. **Hitrost planetov:** trenutni `dailyMotionDeg` je centralna ocena iz dveh položajev, oddaljenih po en dan. To ni natančen trenutni odvod in ne določa zanesljivo časa postaje.
4. **Lunina vozla:** v trenutnem izhodu ni severnega in južnega vozla; treba bo izbrati true ali mean node in to dosledno označiti.
5. **Lokalni koti:** Ascendent, Descendent, MC in IC so izračunani ločeno; njihova geometrijska validacija se nadaljuje čez različne geografske širine in epohe. Na točnem geografskem polu sta lokalna dolžina in meridian nedoločena, zato izračun takšno lokacijo zavrne.
6. **Časovni pas in DST:** rojstni čas je predhodno razrešen prek časovnega pasu. Pri časovnih razlikah okoli sprememb DST moramo preveriti, da se lokalni čas ne premika z nespremenjenim UTC odmikom.
7. **Zgodovinski lokalni srednji čas:** razreševalnik ohrani sekundno natančnost odmika, profil pa izbrani odmik shrani v `birth_utc_offset_seconds`; stolpec z minutami ostaja zaradi združljivosti. Pred produkcijsko objavo je treba uporabiti migracijo `20261224_natal_profile_utc_offset_seconds.sql`.
8. **Omejitve zgodovinskih časovnih pasov:** IANA TZDB ni avtoritativni zgodovinski register. Njeni pred-1970 zapisi so za številne regije nepopolni, lahko opisujejo le del območja in ne zajamejo nujno dejanske krajevne prakse. Sekundna natančnost shranjenega odmika zato pomeni natančen zapis uporabljene baze, ne dokaz, da je ura na posamezni lokaciji takrat res tekla tako. Pri dvomu ima prednost preverjen zgodovinski rojstni zapis; če se shranjeni odmik po posodobitvi podatkov ne ujema več, aplikacija profila ne sme tiho preračunati z drugim trenutkom.
9. **Koordinatni sistem:** pred primerjavo moramo uskladiti geocentrični/topocentrični položaj, geometrijski/apparent položaj, ekliptiko epohe in precesijo/nutacijo. Različnih definicij ne smemo primerjati kot da so iste.
10. **13 ozvezdij:** astronomski efemerid poda ekliptično dolžino; BLINKITA jo nato razvrsti po svoji različičeni tabeli meja. Meje ozvezdij ostanejo ločena plast in niso del efemeridnega motorja.
9. **13 hiš:** trenutni sistem hiš je BLINKITA zaporedje 13 ozvezdij od Ascendenta. Klasične hiše Lillyja ali drugih avtorjev so drugačen interpretativni sistem; ne smemo ju enačiti.

## Predlagani postopek validacije

1. Ustvariti fiksne testne datume in čase: sodobni datum, leto 2027, več zgodovinskih rojstnih datumov ter datume blizu retrogradnih postaj.
2. Za vsako telo pridobiti geocentrično ekliptično dolžino iz JPL Horizons z jasno določenim referenčnim okvirjem in časovno skalo.
3. Izračunati položaje z obstoječim motorjem in kandidati za zamenjavo.
4. Primerjati krožno kotno razliko in zapisati največje, povprečno ter srednje odstopanje.
5. Posebej preveriti Luno, Merkur, zunanje planete, Pluton, retrogradne postaje in prehode čez vsako mejo ozvezdij.
6. Dodati avtomatizirane teste, da prihodnje spremembe ne poslabšajo potrjene natančnosti.
7. Šele nato sprejeti odločitev o zamenjavi motorja.

## Prvi primerjalni rezultati (2026-12-24)

GitHub Actions preizkus #141 je uspešno zaključil sintaktične preglede, vseh 28 testov natalnega jedra in primerjavo z JPL Horizons za tri UTC trenutke: 1985-06-15 00:00, 2000-01-01 00:00 in 2026-12-22 00:00.

### Krožna razlika ekliptične dolžine v stopinjah

| Telo | 1985-06-15 | 2000-01-01 | 2026-12-22 | Začetna meja |
|---|---:|---:|---:|---:|
| Sonce | 0.003781° | 0.004238° | 0.000681° | 0.05° |
| Luna | 0.209199° | 0.022764° | 0.363601° | 0.45° |
| Merkur | 0.003232° | 0.002517° | 0.000441° | 0.05° |
| Venera | 0.006116° | 0.002159° | 0.001992° | 0.05° |
| Mars | 0.005092° | 0.013441° | 0.014336° | 0.05° |
| Jupiter | 0.065838° | 0.146329° | 0.004453° | 0.20° |
| Saturn | 0.076078° | 0.348407° | 0.083900° | 0.45° |
| Uran | 0.094446° | 0.046084° | 0.080671° | 0.20° |
| Neptun | 0.012483° | 0.020048° | 0.035723° | 0.10° |
| Pluton | 0.219443° | 0.006920° | 0.370364° | 0.45° |
| Kiron | 0.950410° | 1.243179° | 0.000547° | 1.50° |

Vsi položaji so bili znotraj trenutno nastavljenih začetnih toleranc. Primerjava hitrosti gibanja za Merkur, Venero, Mars in zunanje planete je bila v vseh treh primerih znotraj 0.001°/dan glede na končno razliko položajev ±1 dan.

### Kako rezultate pravilno razumeti

- To je **začetni vzorec treh datumov**, ne popolna validacija vseh zgodovinskih obdobij, retrogradnih postaj in prehodov čez meje ozvezdij.
- Tolerance so trenutno pragovi za odkrivanje večjih odstopanj, ne dokaz profesionalne efemeridne natančnosti.
- Luna, Saturn in Pluton so pri nekaterih vzorcih razmeroma blizu svojih trenutnih tolerančnih mej.
- Lokalni približek Kirona je od JPL v enem vzorcu odstopal 1.243179°. Zato mora biti JPL-položaj uporabljen, kadar je dosegljiv; Keplerjev približek ostaja jasno označen fallback.
- JPL-jevi geocentrični geometrijski vektorji so primerjani v dogovorjenem fiksnem J2000 ekliptičnem okviru. Primerjava ni veljavna, če se v prihodnje spremeni časovna skala, izvorni okvir ali definicija geometrijskega/apparent položaja brez prilagoditve testov.
- Ascendent, Descendent, MC in IC so preverjeni z ločeno izpeljano računsko potjo, ne z JPL planetarnimi vektorji.

**Naslednja faza:** razširiti testne datume na retrogradne postaje, meje vseh 13 ozvezdij in zgodovinske datume; nato določiti strožje tolerančne cilje za vsako telo posebej.

## Kandidati

- **Astronomy Engine**: MIT; JavaScript/TypeScript; deluje v brskalniku in Node.js; projekt navaja natančnost približno ±1 ločne minute ter testiranje proti JPL Horizons/NOVAS. Kandidat za prvo prototipno primerjavo.
- **JPL Horizons**: referenčni vir za neodvisno validacijo. API omogoča prilagodljive efemeride, vendar je treba upoštevati časovne skale, referenčne ravnine, geocentrični center in morebitne prekinitve storitve.
- **Swiss Ephemeris**: zelo zmogljiv kandidat; pred vključitvijo je obvezna odločitev med AGPL in komercialno licenco. AGPL lahko vpliva na licenciranje celotnega distribuiranega projekta.

## Ne spreminjaj brez validacije

Ne odstranjuj starega modela in ne prepisuj rojstnih izračunov, dokler testni primeri ne dokažejo, da novi motor ohrani pravilno pretvorbo koordinat in BLINKITA meje ozvezdij. Stari in novi rezultat morata biti primerljiva med prehodnim obdobjem.


## Fiksni koordinatni okvir BLINKITA 13

- Lastne 13 neenake meje BLINKITA so fiksne v srednji ekliptiki in enakonočju J2000.
- Planetarne dolžine, Luna, Kiron in JPL-jevi geocentrični geometrijski vektorji se razvrščajo neposredno v istem okviru J2000; ne uporabljamo več približnega enodimenzionalnega odštevanja precesije.
- Ascendent, Descendent, MC in IC se najprej izračunajo v srednji ekliptiki datuma, nato pa se s polno tridimenzionalno inverzno rotacijo IAU 1976 pretvorijo v J2000. S tem se ohrani tudi ekliptična širina, ki jo je pri samem popravku dolžine mogoče izgubiti.
- Nutacija ni vključena; koti so srednji, ne navidezni. Pri prihodnji izboljšavi je treba jasno ločiti srednjo in navidezno ekliptiko.
- Uradna IAU ozvezdja ostajajo ločen klasifikacijski sloj z mejami Delporte B1875. Za ta sloj se vhodni J2000 vektorji pretvorijo v koordinatni sistem B1875 z ločeno funkcijo.

## Koordinatni model opazovalca

- Osnovni natalni položaji planetov so geometrijski in geocentrični: izvor je središče Zemlje (`500@399` v JPL Horizons). Geografska širina in dolžina kraja rojstva ne smeta spreminjati planetarnih ekliptičnih dolžin pri istem UTC trenutku.
- Topocentrična paralaksa Lune v osnovnem natalnem izračunu ni uporabljena. To je zavestna metodološka izbira, skladna z geocentričnim osnovnim zemljevidom; morebitni topocentrični prikaz mora biti ločen, jasno označen izbirni sloj.
- Ascendent, Descendent, MC in IC so lokalni koti: izračun upošteva UTC trenutek, geografsko širino in dolžino, lokalni geometrijski horizont ter meridian.
- CI preverjanje kotov primerja numerični izračun presečišča horizonta z ločeno analitično potjo na 12 lokacijah: od ekvatorja in Ljubljane do 89,9° severno/južno ter obeh strani datumske meje. Preizkus pokriva štiri epohe (1890, 1985, 2000 in 2027), skupaj 192 primerjav za ASC, DSC, MC in IC. Referenčni zvezdni čas uporablja ločeno implementacijo ERFA/SOFA eraGmst82 (IAU 1982), preverjeno z objavljenim testnim vektorjem ERFA; srednja poševnost se izračuna z neodvisno implementacijo IAU 1976 polinoma v TT. Vseh 192 primerjav je v uspešnem CI teku ostalo znotraj 0,001° (3,6 ločne sekunde); odstopanja so bila v izpisu zaokrožena na 0,000000°. Točni geografski poli so izključeni, ker tam geografska dolžina ni enolično določena.
- Iskanje presečišča horizonta zdaj izrecno zajame tudi ničelno višino, ki pade natanko na vzorčno točko polstopinjske mreže; dodan je namenski regresijski test za tak primer.
- Enotski test zagotavlja, da se planetarni položaji in njihove dnevne hitrosti pri istem UTC trenutku ne spreminjajo s krajem opazovalca, medtem ko se lokalni koti spreminjajo.


## Časovne skale UT1, TT in TDB

- Vhodni rojstni trenutek je najprej razrešen v UTC prek zgodovinskega IANA časovnega pasu.
- Od 1972 naprej se uporablja tabela TAI−UTC; TT se izračuna kot UTC + (TAI−UTC) + 32,184 s. Tabela trenutno vsebuje zadnjo objavljeno spremembo z učinkom 2017-01-01 (TAI−UTC = 37 s).
- UT1 se izračuna kot UTC + DUT1. Privzeta vrednost DUT1 je 0 s, ker kalkulator trenutno ne prenaša sprotnih podatkov IERS. To pomeni, da lokalni zvezdni čas ohranja največjo teoretično negotovost do približno 0,9 s, kar ustreza približno 13,5 ločne sekunde vrtenja Zemlje. Klicatelj lahko poda DUT1 v območju ±0,9 s.
- IAU 1976 precesija in srednja poševnost se zdaj vrednotita v TT; orbitalni analitični model uporablja TDB, približan iz TT z vodilnima periodičnima členoma. To ni polna SOFA pretvorba TT↔TDB.
- Pred letom 1972 UTC v današnjem pomenu še ni obstajal. Za zgodovinske datume se vhodni GMT/LMT trenutek obravnava kot UT1, TT−UT1 pa se oceni z Espenak–Meeus polinomom Delta-T. To je modelna ocena, ne zgodovinska meritev UT1. Podprto območje tega zgodovinskega približka je 1600–1971.
- Trenutna lokalna zvezdna formula ostaja zgodovinska GMST formula, usklajena z obstoječo IAU 1976 precesijsko plastjo. Ne smemo je zamenjati z IAU 2006 GMST06: SOFA GMST06 zahteva UT1 za rotacijo in TT za precesijo ter je vezan na IAU 2006 model. Prehod na IAU 2006/2000A mora biti ločen, celovit projekt.

Referenčni standardi: USNO opredeljuje TT = TAI + 32,184 s in podaja zvezo Delta-T; IERS določa UT1−UTC/DUT1; SOFA GMST06 izrecno zahteva ločena UT1 in TT argumenta.


## Shranjeni UTC-trenutek rojstva

Novi profili poleg lokalnega datuma, ure in izbranega odmika shranijo tudi izračunani UTC-trenutek v stolpec `birth_utc_datetime` (`timestamptz`). Pri ponovnem odpiranju profila je ta trenutek avtoritativen: iz lokalnega datuma/ure in shranjenega UTC se rekonstruira fiksni odmik, ne da bi se uporabila trenutna pravila IANA. Tako posodobitev TZDB ne more tiho premakniti že shranjenega rojstnega trenutka. Starejši profili brez tega podatka ostanejo na združljivem postopku z ohranjenim UTC-odmikom; po potrjeni migraciji se ob naslednjem shranjevanju dopolnijo z UTC-trenutkom.
