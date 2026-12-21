# BLINKITA 2027 · Personalizirani koledar in tranziti

Status: načrtovana funkcionalnost; izračun tranzitov še ni implementiran.

## Namen
Uporabnik najprej izdela svojo natalno analizo po obstoječem modelu BLINKITA 13 Zodiakov na `belize.blinkita.com/13-zodiac.html`. Iz preverjene natalne karte nato nastane njegov osebni koledar za leto 2027, razdeljen na 13 koledarskih/ozvezdnih mesecev.

## Uporabniška pot
1. Uporabnik odpre »Moj osebni koledar 2027«.
2. Vnese ime (za osebno izdajo), datum rojstva, lokalno uro rojstva, kraj in državo rojstva.
3. Izbere potrjeno lokacijo iz iskanja; sistem pridobi geografsko širino, dolžino in zgodovinski časovni odmik za datum rojstva.
4. Sistem izdela natalno karto po istem, izrecno označenem modelu BLINKITA kot stran 13 Zodiakov: Sonce, Luna, planeti, Ascendent, 13 neenakih ozvezdnih hiš in stalno izvorno zaporedje.
5. Uporabnik pregleda in potrdi rojstne podatke ter natalni povzetek.
6. Sistem izračuna tranzite za leto 2027 in jih razporedi po 13 mesecih koledarja.
7. Vsak mesec prikaže osebne tranzite, aktivirane natalne hiše, planetarne aspekte, obdobja/vrhunce in osebno interpretacijo.
8. Uporabnik lahko odpre dnevne podrobnosti, shrani osebne opombe in ustvari osebni PDF.
9. Osebni PDF vsebuje diskreten vodni žig z imenom kupca; uporabnik lahko PDF natisne za osebno uporabo.

## Vsebina natalne analize
- Rojstni podatki in uporabljeni časovni pas.
- Sonce, Luna, Ascendent in položaji planetov.
- 13 natalnih hiš, ki se začnejo v ozvezdju Ascendenta.
- Ločena prikazna plast stalnega izvornega zaporedja BLINKITA od Strelca.
- Razlaga planetov v ozvezdjih in natalnih hišah.
- Jasna navedba modela in metodologije; ne predstavljati tega kot univerzalno sprejetega sistema hiš.

## Vsebina mesečnega osebnega koledarja
Za vsak od 13 mesecev:
- datum in ura pomembnih tranzitnih prehodov;
- tranzitni planet in dejansko ozvezdje po izbranih mejah BLINKITA/IAU;
- tranzit skozi uporabnikovo natalno hišo;
- aspekt do natalnega planeta ali točke (konjunkcija, opozicija, kvadrat, trigon, sekstil; orbi in pravila morajo biti določeni ter vidni);
- obdobje vpliva, natančen prehod in retrogradne postaje, kadar so relevantne;
- personalizirana razlaga, ki poveže planet, aspekt, natalno hišo in ozvezdje;
- vprašanje za refleksijo in prostor za osebno opombo.

Ne ustvarjati generičnih mesečnih napovedi. Razlaga mora biti izpeljana iz izračunanih tranzitov in konkretne natalne karte. Tzolk’in ostane ločen, vzporeden časovni sistem in se ne uporablja za izračun astronomskih tranzitov.

## Tehnična načela
- Ponovno uporabiti uporabniško izkušnjo in razlagalno strukturo natalne strani 13 Zodiakov, vendar izračun prenesti v ločeno, testljivo skupno astronomsko jedro.
- Pred produkcijo preveriti natančnost trenutnega izračuna na 13-zodiac strani; trenutna implementacija vsebuje lastne približne astronomske formule. Ne predpostaviti, da je dovolj natančna za vse tranzitne dogodke.
- Izbrati efemeride/astronomsko knjižnico in podatkovne vire z licenco, ki dovoljuje komercialno uporabo in distribucijo v zaprti aplikaciji. Dokumentirati različico, vir, licenco in atribucijo.
- Preveriti izračune s priznanimi referenčnimi efemeridami za testne rojstne karte in več datumov v letu 2027.
- Uporabljati zgodovinski časovni pas za kraj in datum rojstva, vključno s poletnim časom; ne uporabljati zgolj trenutnega UTC odmika.
- Shranjevati izračunane rezultate ločeno od surovih rojstnih podatkov, kjer je to mogoče.
- Vmesnik naj bo ločen od javnega koledarja in dostopen samo lastniku osebnega rezultata oziroma kupcu z ustreznim dostopom.

## Zasebnost in zaščita
- Rojstni datum, ura in kraj so osebni podatki. Pred implementacijo določiti namen, pravno podlago, rok hrambe, uporabniške pravice, ponudnike obdelave in lokacijo shranjevanja.
- Prednost ima izračun v uporabnikovem brskalniku, če je tehnično izvedljiv; privzeto ne pošiljati rojstnih podatkov na strežnik in jih ne zapisovati v analitiko ali dnevnike.
- Če bo potreben strežniški izračun ali shranjevanje, uporabniku jasno prikazati obvestilo o zasebnosti in omogočiti izbris osebnega profila.
- Ne zbirati podatkov o rojstvu za trženje brez ločene, prostovoljne privolitve.
- Uporabnik mora pred izdelavo osebnega PDF-ja potrditi pravilnost rojstnih podatkov in izbranega časovnega pasu.

## Dostava in prodajni tok
- Osebni PDF se izdela po uspešni potrditvi plačila in potrditvi rojstnih podatkov.
- PDF + aplikacija vključuje dostop do osebnega digitalnega koledarja v skladu z izbranim paketom.
- Vodni žig z imenom je diskreten in ne sme prekrivati vsebine.
- Ne obljubljati avtomatske dostave ali avtomatskega preverjanja plačila, dokler to ni dejansko povezano.

## Sprejemni preizkusi
- Ista rojstna karta pri ponovnem izračunu vrne enake položaje in hiše.
- Sprememba kraja ali ure rojstva pravilno spremeni Ascendent in razporeditev hiš.
- Časovni pas in poletni čas sta preverjena za datum rojstva.
- Tranzitni dogodki so preverjeni z neodvisno referenčno efemerido.
- V vsakem od 13 mesecev se pokažejo samo dogodki, ki jih podpirajo izračuni.
- Razlage so dinamično vezane na konkretni tranzit, natalni planet, aspekt in natalno hišo.
- Tzolk’in ostane neodvisen in pravilno izračunan po svojem 260-dnevnem ciklu.
- Osebni podatki niso vključeni v javni URL, analitiko ali nezaščitene dnevnike.
- PDF vsebuje ime kupca kot vodni žig in pravilne osebne mesečne vsebine.

## Razvojni vrstni red
1. Revidirati natalni izračun na strani 13 Zodiakov in zapisati natančna pravila modela.
2. Izbrati in preveriti efemeride ter časovne podatke.
3. Zgraditi skupno astronomsko jedro z avtomatskimi testi.
4. Izračunati natalne položaje in 2027 tranzite.
5. Povezati tranzite z 13 natalnimi hišami in pripraviti dinamične interpretacije.
6. Dodati osebni pogled v digitalni koledar.
7. Dodati personalizacijo PDF-ja in preveriti tisk.
8. Šele nato povezati plačilo, dostop in avtomatsko dostavo.
