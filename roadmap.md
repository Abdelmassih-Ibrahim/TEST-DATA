# DataForge – prioriterad QA-roadmap

## Test Intelligence – levererat i denna version

- [x] Edge cases samt numeriska, text- och datumgränser med förväntad validering.
- [x] Kvalitets- och relationskontroller, fälttäckning och jämförelse mot sparade datasetbaslinjer.
- [x] Redigerbara scenarier och buggrapporter med seed-baserad datasetreproduktion.
- [x] Lokala, redigerbara API-svar-fixtures och simulator utan externa nätverksanrop.
- [x] Återanvändbara recept och ZIP-miljöpaket med dataset, testfall och kontrollrapporter.
- [ ] Synkronisering av QA-artefakter mellan användare/enheter kräver en Lovable-hanterad databasschemaändring; nuvarande QA-artefakter sparas lokalt i webbläsaren.

## P0 – gör data användbar i riktiga testflöden

- [ ] Skapa en OpenAPI 3.1-importör som bygger syntetiska request- och response-payloads från `required`, typer, enum, format och gränsvärden.
- [ ] Lägg till testprofiler: giltig standarddata, gränsvärden, saknade/null-fält och ogiltiga värden. Visa varför varje rad förväntas vara giltig eller ogiltig.
- [ ] Förbättra relationsgeneratorn med referensintegritet och sammanhängande livscykler, till exempel kund → order → betalning → retur.
- [ ] Gör seed-resultat reproducerbara och visa seed, konfigurationsversion och generatorversion så att ett misslyckat test kan återskapas efter framtida generatorändringar.
- [ ] Testa API-nycklar och endpoint under last; inför per-nyckel begränsningar, tydliga svar vid resursgränser och usage/kvotvisning innan bredare CI/CD-användning.
- [ ] Slutför regressionsmatrisen för alla generatorer, relationer, valideringsregler och exportformat.

## P1 – koppla generatorn till QA-verktygen

- [ ] Lägg till export av Playwright-fixtures eller HAR-liknande nätverksstubbar, så genererade API-svar kan användas direkt i end-to-end-tester.
- [ ] Erbjud CI-exempel och en enkel CLI för att generera samma dataset från pipeline med sparad konfiguration och seed.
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
