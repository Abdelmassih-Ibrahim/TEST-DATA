# DataForge – Generator för syntetisk testdata

**Skapa realistisk testdata. Testa säkert. Skydda verklig information.**

DataForge är en modern plattform för generering av syntetisk testdata. Plattformen gör det möjligt att skapa realistiska, anpassningsbara och helt fiktiva dataset för systemutveckling, kvalitetssäkring, testning, demonstrationer och utbildningsmiljöer.

Målet är att förenkla arbetet med testdata och minska behovet av att använda verklig person- eller kundinformation i utvecklings- och testmiljöer.

---

## Innehållsförteckning

- [Om projektet](#om-projektet)
- [Syfte och mål](#syfte-och-mål)
- [Funktioner](#funktioner)
- [Datageneratorer](#datageneratorer)
- [Avancerade inställningar](#avancerade-inställningar)
- [Teknikstack](#teknikstack)
- [Applikationens struktur](#applikationens-struktur)
- [Integritet och säkerhet](#integritet-och-säkerhet)
- [Utvecklingsmöjligheter](#utvecklingsmöjligheter)
- [Installation](#installation)
- [Licens](#licens)

---

## Om projektet

DataForge är en plattform som utvecklats för att möta ett vanligt behov inom modern systemutveckling: tillgången till realistisk testdata utan att behöva exponera verklig information.

Vid utveckling och testning av exempelvis affärssystem, e-handelsplattformar och kundhanteringssystem behövs ofta stora mängder data för att kunna testa funktionalitet, prestanda och olika användarscenarier.

Att använda verkliga personuppgifter i sådana miljöer kan innebära onödiga integritets- och säkerhetsrisker.

DataForge erbjuder ett alternativ genom att generera syntetisk data från grunden. Användaren kan själv välja datatyp, anpassa innehållet och exportera resultatet i format som passar olika tekniska behov.

## Syfte och mål

Projektets huvudsakliga mål är att utveckla en användarvänlig och flexibel plattform för syntetisk testdatagenerering.

Plattformen har följande mål:

- Förenkla skapandet av testdata för utvecklare och testare.
- Minska behovet av verkliga personuppgifter i testmiljöer.
- Erbjuda flera typer av datageneratorer.
- Möjliggöra anpassning av dataset efter specifika behov.
- Stödja flera vanliga exportformat.
- Skapa en tydlig och effektiv användarupplevelse.
- Bygga en skalbar grund för framtida funktionalitet.

## Funktioner

### Dashboard

En central översikt där användaren får tillgång till plattformens viktigaste funktioner och statistik.

Här visas bland annat:

- Antal genererade dataset.
- Totalt antal genererade poster.
- Senast skapade dataset.
- Sparade konfigurationer.
- Senaste aktivitet.
- Snabbåtkomst till datageneratorerna.

### Datagenerering

Användaren kan välja mellan olika kategorier och konfigurera vilken typ av syntetisk data som ska skapas.

### Förhandsgranskning

Innan export kan användaren granska det genererade resultatet i en strukturerad datatabell.

Funktionaliteten omfattar bland annat:

- Sökning bland poster.
- Sortering av kolumner.
- Sidindelning.
- Visning av datatyper.
- Kontroll av genererade värden.
- Möjlighet att generera om datasetet.

### Export

Genererade dataset kan exporteras i flera format:

- CSV
- JSON
- XML
- SQL
- XLSX

Det finns även stöd för att kopiera data och välja vilka kolumner som ska ingå i exporten.

### Mallar

Fördefinierade mallar gör det möjligt att snabbt skapa testdata för vanliga användningsområden.

Exempel:

- Svensk kunddatabas.
- E-handel och orderhantering.
- Banktransaktioner.
- Personal- och HR-system.
- CRM-system.
- Försäkringsärenden.
- SaaS-prenumerationer.
- Lager och logistik.
- Supportköer och SLA.
- API-händelser och fel.
- Säkerhets- och auditloggar.
- IoT-telemetri.
- Namnmaskerade testidentiteter.

### Sparade konfigurationer

Användaren kan spara sina inställningar och återanvända dem vid framtida genereringar.

Det ska även vara möjligt att:

- Byta namn på konfigurationer.
- Duplicera inställningar.
- Ta bort sparade konfigurationer.
- Visa tidigare genereringar.

---

## Datageneratorer

DataForge är uppbyggt kring flera olika datakategorier.

| Generator | Beskrivning |
|---|---|
| Persondata | Fiktiva personer, kontaktuppgifter och demografisk information |
| Företagsdata | Företagsnamn, branscher och organisationsinformation |
| Finansiell data | Transaktioner, fakturor och ekonomiska uppgifter |
| E-handelsdata | Kunder, produkter, beställningar och leveranser |
| HR-data | Anställda, avdelningar, löner och organisationsstrukturer |
| Teknisk data | JSON, XML, CSV, SQL och API-payloads |
| SaaS & fakturering | Prenumerationer, planer, fakturering och betalstatus |
| Lager & logistik | Sändningar, transportörer, spårning och leveransstatus |
| Kundsupport | Ärenden, prioritet, svarstider, team och SLA |
| API & händelser | Trace-ID, statuskoder, payloads och svarstider |
| Säkerhet & audit | Inloggningshändelser, MFA, behörigheter och auditloggar |
| IoT & telemetri | Sensorvärden, enheter, kvalitetsstatus och tidsserier |
| Vårdadministration | Boknings- och mottagningsdata utan patientuppgifter |
| Försäkringsärenden | Syntetiska skadeärenden, belopp och riskstatus |

### Persondata

Genererar fiktiva personer med anpassningsbara egenskaper såsom:

- Förnamn och efternamn.
- Ålder och födelsedatum.
- Land och nationalitet.
- Stad och postnummer.
- Fiktiv gatuadress.
- E-postadress och telefonnummer.
- Yrke och civilstånd.

### Företagsdata

Genererar artificiell företagsinformation med exempelvis:

- Företagsnamn.
- Bransch.
- Företagsstorlek.
- Antal anställda.
- Omsättning.
- Land och stad.
- Syntetiska organisationsidentifierare.
- Kontaktperson.
- Exempelbaserad webbadress.

### Finansiell data

Genererar artificiella ekonomiska uppgifter:

- Transaktioner.
- Fakturanummer.
- Belopp och valutor.
- Betalningsstatus.
- Kundsaldon.
- Syntetiska riskkategorier.

### E-handelsdata

Skapar sammanhängande testdata för e-handelsplattformar:

- Kunder.
- Produkter.
- Produktkategorier.
- Beställningar.
- Orderhistorik.
- Leveransinformation.
- Returer.
- Betalningsmetoder.
- Varukorgar.

### HR-data

Genererar testdata för personal- och personalsystem:

- Anställda.
- Avdelningar.
- Befattningar.
- Löner.
- Anställningsdatum.
- Chefer.
- Organisationshierarkier.
- Anställningsstatus.

### Teknisk data

Ger möjlighet att skapa strukturerad testdata för tekniska system:

- JSON-objekt.
- XML-strukturer.
- CSV-filer.
- SQL INSERT-satser.
- API-förfrågningar.
- API-svar.
- Databasposter.
- Mockdata.

### QA-scenarier

Utöver de generella datatyperna finns specialiserade generatorer för SaaS-fakturering,
supportflöden, logistik, API-observabilitet, säkerhetsaudit, IoT, vårdadministration
och försäkringsärenden. Identifierare märks med `SYN-`, och säkerhetsloggar använder
dokumentationsreserverade IP-intervall.

För testidentiteter kan användaren välja frukt som förnamn och blomma som efternamn
i stället för personnamnslistorna. Exempel: `Äpple Tulpan`.

---

## Avancerade inställningar

För att ge användaren större kontroll över resultatet finns möjlighet att anpassa genereringen genom flera inställningar.

Exempel på konfigurerbara parametrar:

- Antal poster.
- Land.
- Språk.
- Åldersintervall.
- Könsfördelning.
- Datakomplexitet.
- Obligatoriska och valfria fält.
- Andel tomma värden.
- Andel dubbletter.
- Egna fältnamn.
- Namnstil för syntetiska testidentiteter.
- Anpassade värden.
- Datumintervall.
- Numeriska intervall.
- Relationer mellan olika dataset.

En viktig funktion är möjligheten att skapa sammanhängande dataset.

Exempelvis kan användaren generera 100 kunder, 250 beställningar och 400 transaktioner där varje beställning är kopplad till en befintlig genererad kund.

---

## Teknikstack

DataForge bygger på moderna tekniker för webbutveckling.

| Teknik | Användningsområde |
|---|---|
| React | Uppbyggnad av användargränssnittet |
| TypeScript | Typsäker och strukturerad utveckling |
| Tailwind CSS | Design och responsiv styling |
| shadcn/ui | Återanvändbara gränssnittskomponenter |
| Supabase | Autentisering och datalagring |
| Git | Versionshantering |

Applikationen är strukturerad med fokus på återanvändbara komponenter och en tydlig separation mellan gränssnitt, datagenerering och datalagring.

## Applikationens struktur

Plattformen är uppdelad i följande huvudsektioner:

| Sektion | Funktion |
|---|---|
| Dashboard | Översikt och statistik |
| Generate Data | Skapa och konfigurera testdata |
| Templates | Fördefinierade datamallar |
| My Datasets | Hantera genererade dataset |
| API & Integrations | API-dokumentation och integrationer |
| Documentation | Dokumentation och användarinformation |
| Settings | Användarinställningar |

## Integritet och säkerhet

Integritet är en central del av DataForges grundidé.

Plattformen är utformad för att generera syntetisk information från grunden och ska inte vara beroende av verkliga kundregister eller personuppgifter.

Viktiga principer:

- All genererad persondata ska vara fiktiv.
- Verkliga kunddatabaser ska inte behöva laddas upp.
- E-postadresser ska använda reserverade testdomäner.
- Telefonnummer ska använda lämpliga testvärden.
- Giltiga personnummer och andra känsliga identifierare ska inte genereras.
- Finansiell information ska vara helt artificiell.
- Genererade dataset ska tydligt märkas som syntetiska.

**Observera:** Syntetisk data innebär inte automatiskt att all behandling är GDPR-kompatibel. Det beror även på hur informationen genereras, lagras och används.

## Utvecklingsmöjligheter

DataForge har en grund som kan vidareutvecklas med fler funktioner och integrationsmöjligheter.

Möjliga framtida förbättringar:

- Fler datageneratorer.
- Mer avancerade relationer mellan dataset.
- Utökade exportformat.
- API-nyckelhantering.
- Automatiserad testdatagenerering.
- Integration med CI/CD-processer.
- Förbättrad användar- och behörighetshantering.
- Utökad dokumentation.
- Stöd för större dataset och mer avancerade konfigurationer.

---

## Installation

För att köra projektet lokalt behöver du ha Node.js och npm installerat.

**1. Klona projektet**

```bash
git clone <repository-url>
```

**2. Gå till projektmappen**

```bash
cd dataforge
```

**3. Installera beroenden**

```bash
npm install
```

**4. Starta utvecklingsservern**

```bash
npm run dev
```

Applikationen blir därefter tillgänglig via den lokala adress som visas i terminalen.

Eventuella miljövariabler för Supabase behöver konfigureras separat.

---

## Licens

Projektets licens och användningsvillkor fastställs separat.

---

<p align="center">

**DataForge**

*Smarter test data. Safer development.*

</p>
