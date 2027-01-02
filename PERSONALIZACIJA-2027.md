# BLINKITA 2027 · Personalizirani koledar in tranziti

Status: prva delujoča razvojna različica osebnega koledarja je dodana v `belize-blinkita/osebni-koledar-2027.html`. Obstoječi natalni izračun je ponovno uporabljen brez poseganja v njegovo računsko logiko. Povezava iz natalne strani shrani rojstne podatke samo v lokalni brskalnik. Tranzitni pregled je dnevni prototip; pred prodajno izdajo potrebuje preverjanje natančnih datumov in ur z neodvisno efemerido.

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
- Natalni izračun je obstoječa, uporabničino preverjena osnova. Ne prepisuj ali spreminjaj ga brez konkretnega razloga; tranzitni modul naj uporablja isto funkcijo `calc()` in iste meje 13 ozvezdij.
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
1. Ohraniti obstoječi natalni izračun in njegovo uporabniško pot.
2. Povezati natalno stran z osebnim koledarjem prek lokalnega, izrecnega shranjevanja rojstnih podatkov.
3. Nadaljevati tranzitni modul: preveriti izračune, orbise, retrogradne prehode in natančne datume z neodvisno efemerido.
4. Razširiti mesečne razlage, da vključujejo konkretne tranzitne planete, aspekte, ozvezdja in aktivirane natalne hiše.
5. Dodati osebne zapiske, shranjevanje in dnevni prikaz v digitalni koledar.
6. Dodati personalizacijo PDF-ja z imenom kupca in preveriti tisk.
7. Šele nato povezati plačilo, dostop in avtomatsko dostavo.


## Trenutna izvedba · 20. 12. 2026
- Natalna stran `https://belize.blinkita.com/13-zodiac.html` ima dodan gumb za izrecno shranjevanje rojstnih podatkov v `localStorage` pod ključem `blinkita.personalNatal.v1` in prehod na osebni koledar.
- Osebni koledar: `https://belize.blinkita.com/osebni-koledar-2027.html`.
- Osebni koledar ponovno izračuna natalno karto z isto funkcijo `calc()`, nato dnevno skenira tranzite od 18. 12. 2026 do 17. 12. 2027, išče aspekte do natalnih točk in obdobja prehodov počasnejših planetov skozi 13 natalnih hiš.
- Rojstni podatki ostanejo v lokalnem brskalniku; brisanje je na voljo z gumbom v osebnem koledarju. Trenutna različica še ne uporablja uporabniškega računa ali strežniške sinhronizacije.
- Planetarij: `planetarij.html` je nadgrajen z zvezdnim katalogom, ozvezdnimi črtami in mejami, imeni, prikazom planetov, izborom lokacije/datuma/ure, približevanjem, 13 bližnjicami do ekliptičnih ozvezdij in klikljivimi zvezdnimi kartotekami.
- Planetarij uporablja d3-celestial (BSD-3-Clause) in lokalne podatkovne datoteke. Evidenca virov je v `assets/planetarium/THIRD-PARTY-NOTICES.md`. Pred komercialno izdajo je treba potrditi licenčne pogoje vsakega izvornega kataloga; BSD licenca programske knjižnice sama po sebi ne potrjuje pravic do vseh podatkovnih zbirk.
- Zvezdni katalog je J2000; trenutni prikaz ni namenjen astrometriji ali navigaciji. DSO katalog še ni vključen, ker je treba pred vključitvijo posebej potrditi pogoje njegove uporabe.


## Izvoz osebnih zapiskov · BLINKITA Living Time

Gumb »Izvozi moje zapiske« pripravi prenosno datoteko JSON z različico sheme 1:
- `blinkita13_note_YYYY-MM-DD` → `notes.day[]`
- `blinkita13_moon_note_YYYY-MM-DD` → `notes.moon[]`
- Vsak zapis vsebuje datum `YYYY-MM-DD` in izvirno besedilo zapiska.
- Izvoz ne vključuje rojstnih podatkov iz ločenega ključa `blinkita.personalNatal.v1).
- Izvoz ne spreminja ali briše izvornih vrednosti v brskalniku.

Datoteka uporablja format `BLINKITA_LIVING_TIME_NOTES`, `schemaVersion: 1`, izvor `BLINKITA 13 standalone calendar` in časovni pas `America/Belize`. Uvozni sistem BLINKITA OS preveri to pogodbo pred prikazom predogleda.
