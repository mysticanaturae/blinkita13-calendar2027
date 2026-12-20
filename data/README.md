# Astronomski podatki BLINKITA 13

## Meje ozvezdij

`iau-constellation-bounds.json` vsebuje 88 poligonov uradnih ozvezdij v koordinatah J2000. Podatkovni niz je iz projekta [d3-celestial](https://github.com/ofrohn/d3-celestial), ki meje pripisuje katalogu Davenhall & Leggett (1989), VI/49, in mejam Delporte (1930), ki jih je sprejela IAU. IAU potrjuje, da je vsako od 88 ozvezdij določeno kot območje neba z uradno mejo.

## Planetarni prehodi

`planetary-events-2027.json` je podatkovna datoteka za preverjene prehode. Trenutno je seznam dogodkov namenoma prazen: podatkov ne bomo ugibali ali izpeljevali iz astroloških znamenj.

Vsak dogodek bo imel obliko:

```json
{
  "body": "saturn",
  "bodyName": "Saturn",
  "date": "2027-01-01",
  "time": "14:32",
  "from": "Aquarius",
  "to": "Cetus",
  "raDeg": 12.3456,
  "decDeg": -3.2100,
  "direction": "direct"
}
```

- `date` in `time` sta lokalna datuma/ura v Belizeju (America/Belize, UTC−6).
- `raDeg` in `decDeg` sta koordinati položaja, uporabljeni za določitev ozvezdja.
- Primarno ozvezdje se določi iz koordinat po poligonih IAU.
- Sosednje ozvezdje se lahko izračuna iz najbližje meje; prikaže se le, kadar je telo znotraj 2,5° od druge meje.
- Retrogradni prehodi se shranijo kot ločeni dogodki, z ustrezno smerjo.

Vir položajev bo JPL Horizons. Pred objavo morajo biti dogodki preverjeni in časi pretvorjeni v Belize lokalni čas.
