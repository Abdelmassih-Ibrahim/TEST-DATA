# DataForge – prioriterad QA-roadmap

## Stage 01 — Industrial Intelligence foundation

- [x] Product vision defined as a premium Quality Engineering Platform.
- [x] Design direction established around deep graphite surfaces, technical
  editorial typography, safety accents and compact architectural layouts.
- [x] Navigation reorganized into Quality grid, Engineering and Administration.
- [x] Connected product chain defined:
  data -> relationships -> test intelligence -> automation -> evidence -> decision.
- [x] Component principles and Stage 02 priorities documented in
  [INDUSTRIAL_INTELLIGENCE.md](./INDUSTRIAL_INTELLIGENCE.md).

## Stage 02 — next implementation cycle

- [ ] Add a shared route-level context header with project, environment and
  lifecycle state.
- [ ] Build reusable evidence rails for datasets, test runs and release decisions.
- [ ] Rebuild the generator around intent, configuration and evidence stages.
- [ ] Make Traceability Map and next-action behavior consistent across the QA flow.
- [ ] Add route and visual smoke coverage for desktop, mobile and dark/light themes.

## Test Intelligence – levererat i denna version

- [x] Edge cases samt numeriska, text- och datumgränser med förväntad validering.
- [x] Kvalitets- och relationskontroller, fälttäckning och jämförelse mot sparade datasetbaslinjer.
- [x] Redigerbara scenarier och buggrapporter med seed-baserad datasetreproduktion.
- [x] Lokala, redigerbara API-svar-fixtures och simulator utan externa nätverksanrop.
- [x] Återanvändbara recept och ZIP-miljöpaket med dataset, testfall och kontrollrapporter.
- [x] Import av OpenAPI 3.x requestBody-scheman och JSON Schema med lokala referenser, fälttyper, required, enum, format och grundläggande gränser.
- [x] Regelbaserad generering och lokal kontraktsvalidering med null-, saknade-, typ- och gränsfall.
- [x] Pairwise-kombinationer, flerstegsflöden och Gherkin-export.
- [x] Export av Playwright-, Cypress-, Postman/Newman-, Gherkin-, JUnit- och GitHub Actions-underlag.
- [x] Lokala körresultat, körhistorik och kvalitetsgrindar för fälttäckning och fel.
- [x] Fälttäckning är uttryckligen märkt som fälttäckning, inte kod- eller funktionstäckning.
- [ ] Synkronisering av QA-artefakter mellan användare/enheter kräver en Lovable-hanterad databasschemaändring; nuvarande QA-artefakter sparas lokalt i webbläsaren.

## P0 – gör data användbar i riktiga testflöden

- [ ] Utöka kontraktsimporten med YAML, response-scheman och fler JSON Schema-keywords. Nuvarande import är JSON-only, arbetar med OpenAPI requestBody och hämtar inte externa `$ref`.
- [ ] Lägg till applikationsspecifika assertions och verifiering av svarskroppar. Nuvarande lokala körning validerar testvärden mot importerade regler; exporterade API-tester använder statuskod som grundassertion.
- [ ] Förbättra relationsgeneratorn med referensintegritet och sammanhängande livscykler, till exempel kund → order → betalning → retur.
- [ ] Gör seed-resultat reproducerbara och visa seed, konfigurationsversion och generatorversion så att ett misslyckat test kan återskapas efter framtida generatorändringar.
- [ ] Testa API-nycklar och endpoint under last; inför per-nyckel begränsningar, tydliga svar vid resursgränser och usage/kvotvisning innan bredare CI/CD-användning.
- [ ] Slutför regressionsmatrisen för alla generatorer, relationer, valideringsregler och exportformat.

## P1 – koppla generatorn till QA-verktygen

- [ ] Lägg till Playwright-fixtures eller HAR-liknande nätverksstubbar för mockning av svar; nuvarande Playwright-export kör request-testfall mot användarens endpoint.
- [ ] Lägg till en CLI för att generera samma dataset från pipeline med sparad konfiguration och seed. GitHub Actions-exempel och JUnit-export finns redan.
- [ ] Utöka region-, språk- och formatstöd stegvis; låt varje landspaket ha verifierade testvärden och reserverade kontaktuppgifter.
- [ ] Förbättra förhandsgranskningen med schemafel, gränsvärdesmarkeringar, referenskontroller och sammanfattning av null/dubbletter.

## P2 – produkt- och driftmognad

- [ ] Kör användbarhetstest för mobil/desktop, mörkt tema och tangentbords-/skärmläsarstöd.
- [ ] Testa inloggning, konfigurationssynk, historik, återkallande av API-nyckel och felhantering för molnsparning.
- [ ] Utvärdera XLSX och fler API-format utifrån faktiska kundflöden; dokumentera formatbegränsningar och maximal svarsstorlek.
- [ ] Publicera tydliga integritetsbegränsningar: syntetiskt betyder inte automatiskt anonymt eller GDPR-kompatibelt i alla användningar.

## Varför dessa prioriteringar?

- OpenAPI är ett standardiserat maskinläsbart API-kontrakt som kan användas av dokumentations-, klient- och testverktyg. Schemaimport ger DataForge en väg från generiska affärsdata till data som matchar användarens faktiska API.
- Schemathesis visar värdet av schema-baserad property testing, negativa scenarier och sammanlänkade fleroperationsflöden. Det gör edge-case- och workflow-profiler särskilt relevanta för QA.
- Playwright stöder mockning av HTTP-trafik och återspelning av HAR, vilket gör testfixturer till en naturlig integration för DataForge.
- OWASP API Security Top 10 tar bland annat upp autentisering, auktorisering och obegränsad resurskonsumtion. API-nycklar behöver därför kompletteras med skydd mot överanvändning och tydlig driftinsyn.
- Faker dokumenterar att seed kan ge reproducerbara resultat, men att samma seed kan ge andra värden efter uppgraderingar. Generatorversion bör därför följa med seed och sparad konfiguration.

## Källor

- [OpenAPI Specification 3.1.1](https://spec.openapis.org/oas/v3.1.1.html)
- [Schemathesis – property-based API testing](https://schemathesis.readthedocs.io/en/stable/)
- [Playwright – Mock APIs and HAR replay](https://playwright.dev/docs/mock)
- [OWASP API Security Top 10 – 2023](https://owasp.org/API-Security/editions/2023/en/0x11-t10/)
- [Faker – reproducible results](https://fakerjs.dev/guide/usage.html#reproducible-results)
