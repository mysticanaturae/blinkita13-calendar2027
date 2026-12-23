# BLINKITA Planetarium Premium

Status: active development. The branch is isolated from production. The calculation core, interpretation data, historical timezone resolver and first browser-based natal-chart interface have been added. Independent ephemeris benchmarking and authenticated profile storage remain outstanding.

## Product boundary

The free planetarium remains an open astronomical explorer: sky, planets, 88 IAU constellations, deep-sky objects, date/time and observing location.

Premium adds a private personal astronomy/astrology workspace. It does not replace the free planetarium and does not mix astronomy with the traditional Maya Tzolk'in system.

## Confirmed product direction

- Use the existing BLINKITA 13 Zodiakov / 13 Houses natal calculation as the starting point.
- Preserve all 13 actual IAU constellations intersected by the ecliptic, including Ophiuchus/Kačenosec.
- Preserve unequal constellation boundaries and unequal house spans; do not use a 12-sign wheel or equal 30-degree sectors.
- The natal sequence starts with the user's Ascendant constellation. Keep the fixed BLINKITA origin sequence from Sagittarius as a separate reference layer.
- Keep Tzolk'in as a parallel, independent time system; never use it to calculate astronomical positions or transits.
- Support multiple saved natal profiles per account (e.g. self and family members).
- Existing intended membership pricing: €13 / month or €130 / 12 months. Calendar PDF/app purchases remain separate from the natal-analysis membership.

## Premium modules

### 1. Personal natal chart
- Inputs: profile name, birth date, exact local birth time, birth city/country.
- Resolve coordinates and historical IANA timezone/DST for the birth date; show the resolved place and time-zone assumption for confirmation.
- Calculate Sun, Moon, planets and Ascendant against the BLINKITA 13-constellation boundaries.
- Show 13 unequal natal houses beginning with the Ascendant constellation.
- Show both the personal house order and each constellation's fixed origin position in the BLINKITA sequence.
- Explain planets in constellations and houses using the existing BLINKITA interpretation model.

### 2. Saved profiles
- Multiple independent profiles per signed-in account.
- Rename, update, recalculate and delete profiles.
- Never expose birth details in public URLs, analytics or application logs.
- Prefer local calculation; persist only what is necessary and clearly explain storage/retention.

### 3. Personal transits
- Current and future transits to the saved natal chart.
- Transit planet, actual constellation, natal house, aspect, orb, exact pass, retrograde station and influence period where applicable.
- 13-month personal calendar view.
- Every interpretation must be derived from the actual natal/transit calculation, not generic monthly text.
- Validate ephemeris and event times against an independent reference before commercial release.

### 4. Personal reports
- Downloadable PDF with profile name, confirmed birth data, chart, 13 houses and interpretations.
- Later extend to transit/year reports.
- Keep report generation separate from the public/free sky explorer.

## Membership and access

- Existing BLINKITA/YOUNIQUE Supabase authentication and membership infrastructure may be reusable; verify project configuration, redirect allowlist and RLS before connecting this app.
- Entitlement must be checked against authenticated membership data, not a client-side flag or localStorage value.
- Do not store payment secrets in the browser or repository.
- PayPal and manual bank transfer are the selected payment methods. Checkout is not yet live: configure PayPal subscription plans, verified webhooks and server-side membership lifecycle before accepting automatic recurring payments. Bank transfers require manual receipt confirmation before server-side activation.
- Do not mark a membership active from a browser action. Only a verified server-side payment event may grant or renew paid access.

## Calculation and quality requirements

- Extracted the existing natal calculation into `assets/planetarium/js/natal-core.js`, preserving the existing BLINKITA 13 algorithm and its 13-house output.
- Extracted the existing Slovenian house, planet and constellation interpretation data into `assets/planetarium/js/natal-interpretations.js`.
- Added `assets/planetarium/js/natal-timezone.js` to resolve historical IANA offsets, including DST gaps and repeated local times.
- Added `tests/natal-core.test.mjs` for the 13-house model, all 13 boundaries, invalid input and historical timezone cases. Equivalent runtime checks were executed during extraction.
- Record the calculation version and boundary dataset version with each saved chart.
- Test repeatability, location changes, birth-time changes, historical timezone/DST, boundary-edge births and all 13 constellation assignments.
- Compare planetary positions and transit event times with JPL Horizons or another independent high-precision ephemeris before commercial release. The current natal page's analytical planetary model is a starting point, not a substitute for validation. JPL Horizons documentation: https://ssd-api.jpl.nasa.gov/doc/horizons.html.
- Keep the public planetarium's current behavior unchanged while this work is developed.

## Implementation sequence

1. Isolate and test the current 13-zodiac natal calculation core.
2. Build the Premium natal-chart interface in this branch. (Initial form, place search, IANA timezone resolution, planet table and expandable 13-house interpretation view are implemented at `premium/index.html`.)
3. Reuse the existing BLINKITA account system after verifying redirect and RLS configuration.
4. Add secure saved-profile storage and membership entitlement checks.
5. Validate the ephemeris and build the transit engine.
6. Add PDF reports.
7. Connect checkout only after the payment provider is chosen and webhook flow is configured.
8. Release only after end-to-end tests; keep production untouched until explicit approval.
