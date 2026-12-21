# BLINKITA planetarium · third-party notices

## d3-celestial
- Project: https://github.com/ofrohn/d3-celestial
- Version source: upstream master snapshot retrieved 20 December 2026; record the exact upstream commit before public production release.
- Software license: BSD 3-Clause. The upstream LICENSE file is reproduced in `LICENSE.d3-celestial.txt`.
- Copyright: Copyright (c) 2015, Olaf Frohn. All rights reserved.
- Local files: `vendor/celestial.min.js`, `vendor/celestial.css`.

## D3.js and d3-geo-projection
- D3.js v3 distribution: bundled from the d3-celestial upstream repository; license notice in `vendor/LICENSE.d3.txt`.
- d3-geo-projection: bundled from the d3-celestial upstream repository; MIT license notice in `vendor/LICENSE.d3-geo-projection.txt`.
- The exact bundled dependency versions/commits should be pinned in the release manifest before production.

## Astronomy catalogue data
The initial sky catalogue is derived from the datasets distributed by d3-celestial. Its upstream documentation identifies:
- Star positions: XHIP, Extended Hipparcos Compilation, Anderson & Francis (2012), VizieR V/137D.
- Constellation names/lines: IAU constellation material with modifications by Olaf Frohn.
- Constellation boundaries: Davenhall & Leggett (1989), Catalogue of Constellation Boundary Data, VizieR VI/49.
- Planetary orbital elements: JPL approximate planetary positions.
- Star-name file retained in this project is reduced to English proper names and standard designations; multilingual fields are omitted.

The upstream data documentation is at https://github.com/ofrohn/d3-celestial/tree/master/data and source references are listed in its README. CDS requires users to comply with each dataset's specific licence and to cite the dataset/service. Therefore this notice is a provenance record, not a blanket legal clearance. Before commercial production release, confirm the applicable reuse terms for each catalogue and replace any dataset whose terms do not clearly permit the intended redistribution.

## BLINKITA original work
The BLINKITA interface, Slovenian editorial descriptions, product logic, original design and integration code are maintained separately from third-party software and datasets.
