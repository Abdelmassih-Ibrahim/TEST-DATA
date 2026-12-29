# DataForge · syntetiska testdata

Hur testar man ett köpflöde utan att använda riktiga kunduppgifter? Jag byggde DataForge med AI-stöd under en kurs om GDPR. Verktyget skapar fiktiva data som går att exportera och använda i tester.

![DataForge med förhandsvisning av en svensk kunddatabas](docs/overview.png)

## Så testas generatorn

I ett köpflöde kan antalet rader stämma även om en beställning saknar en giltig kund. [Testsviten i Vitest](src/test/generator.test.ts) kontrollerar därför både korrekta och avsiktligt felaktiga data.

| Scenario | Vad testet kontrollerar |
| --- | --- |
| Tre kunder, två beställningar per kund och två transaktioner per beställning | Alla tre tabellrelationer ska vara giltiga. SQL-exporten ska innehålla både primärnyckel och främmande nyckel för `customer_id`. |
| Trasiga relationer och dubbletter | Kontrollen ska upptäcka referenser till poster som saknas och fel i primärnycklar. Två körningar med samma inställningar ska återskapa samma fel. |
| 100 genererade e-postadresser | Varje adress ska sluta på `.test` eller `.example`. |

Efter [installationen](#kom-igång) kan du köra testerna med `npm run test`. [Läs testkoden](src/test/generator.test.ts) · [Integritet och begränsningar](#integritet-och-begränsningar)

**Status** · Datagenerering, export och lokala kvalitetskontroller finns på plats. Molnsynkronisering, YAML-import och CLI-stöd är planerade.

## Innehåll

- [Vad projektet kan göra](#vad-projektet-kan-göra)
- [Kom igång](#kom-igång)
- [Miljövariabler](#miljövariabler)
- [Användning](#användning)
- [API](#api)
- [Test Intelligence](#test-intelligence)
- [Projektstruktur](#projektstruktur)
- [Teknikstack](#teknikstack)
- [Kommandon](#kommandon)
- [Integritet och begränsningar](#integritet-och-begränsningar)
- [Roadmap](#roadmap)

## Vad projektet kan göra

### Generera dataset

I **Skapa data** kan du välja mellan 14 generatorprofiler:

- Persondata
- Företag
- Finans
- E-handel
- HR
- Teknisk data
- SaaS och fakturering
- Lager och logistik
- Kundsupport
- API-händelser
- Säkerhet och audit
- IoT och telemetri
- Vårdadministration
- Försäkringsärenden

Varje generering kan anpassas med antal poster, land, språk, ålders- och
datumintervall, numeriska gränser, fält, nullvärden, dubbletter,
komplexitetsnivå och tabellnamn.

### Reproducerbar och relationsbaserad data

- **Återskapa data.** Nya poster i historiken sparar det startvärde (seed) och de inställningar för testfel som användes. Öppna posten i samma generatorversion för att få samma rader. Äldre poster kan sakna startvärdet.
- **Relationsläge** kan skapa sammanhängande data, till exempel kunder, order
  och transaktioner.
- **Valideringssammanfattning** visar radantal, nullvärden, dubbletter och
  syntetiska säkerhetskontroller.

### Förhandsgranska och exportera

Granska och sortera tabellen innan du exporterar. Om du söker i tabellen exporteras bara träffarna. Dolda kolumner följer inte med. Rensa sökningen och visa alla kolumner för att få hela tabellen.

| Format | Användning |
| --- | --- |
| CSV | Tabellbaserad import och analys |
| JSON | Rå datasetstruktur |
| API JSON | Dataset med metadata för API-användning |
| XML | Strukturerade XML-integrationer |
| SQL | Körbar SQL-fil med tabellskapande och `INSERT`-satser för SQL Server, PostgreSQL, MySQL eller SQLite |
| XLSX | Excel-arbetsbok med stöd för flera tabeller |

### Mallar och dataset

I **Mallar** kan du förhandsvisa alla 15 mallar och växla mellan tabeller som hör ihop. Välj **Använd mall** för att gå vidare till generatorn.

I **Mina dataset** kan du öppna sparade inställningar och tidigare körningar. Lokal historik och lokala inställningar hör till det valda projektet och den valda miljön. Använd **Ctrl + K** för att söka efter mallar och sparade poster.

### Test Intelligence

Test Intelligence är projektets QA-fokuserade del och innehåller bland annat:

- edge-case-scenarier och gränsvärden för text, tal och datum,
- kvalitets-, relations- och fälttäckningskontroller,
- import av OpenAPI 3.x `requestBody`-scheman och JSON Schema,
- positiva och negativa kontraktsfall,
- pairwise-kombinationer och flerstegsflöden,
- lokala API-fixtures och simulatorer utan externa nätverksanrop,
- buggrapporter, reproducerbara seed-baserade dataset och QA-paket,
- export för Playwright, Cypress, Postman/Newman, Gherkin, JUnit och GitHub Actions.

## Kom igång

### Förutsättningar

- Node.js 20 eller senare rekommenderas.
- npm eller Bun.
- Supabase-anslutning krävs för autentisering, molndata och API-nycklar.

### Installera och starta

```bash
git clone https://github.com/Abdelmassih-Ibrahim/TEST-DATA.git
cd TEST-DATA
npm install
npm run dev
```

Öppna sedan adressen som Vite visar i terminalen, normalt
`http://localhost:5173`.

Med Bun kan du i stället använda:

```bash
bun install
bun run dev
```

### Produktionsbuild

```bash
npm run build
npm run preview
```

## Miljövariabler

Skapa en `.env`-fil lokalt. Lägg aldrig riktiga hemligheter i Git.

```env
SUPABASE_URL=https://<project>.supabase.co
SUPABASE_PUBLISHABLE_KEY=<publishable-key>
VITE_SUPABASE_URL=https://<project>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=<publishable-key>
```

`VITE_*` används av klienten. Serverfunktioner använder motsvarande variabler
utan `VITE_`. I Lovable Cloud hanteras anslutning och hemligheter av
plattformen; ändra inte migrations- eller genererade filer manuellt.

För lokal kontrakts- och API-testning kan även följande variabel användas:

```env
TEST_BASE_URL=http://127.0.0.1:3000
```

## Användning

1. Öppna **Skapa data**.
2. Välj en generatorprofil eller en mall.
3. Anpassa fält, mängd, seed och relationsinställningar.
4. Generera datasetet och kontrollera valideringssammanfattningen.
5. Förhandsgranska tabellen och exportera i önskat format. För SQL väljer du databasdialekt; filen skapar som standard tabellen om den saknas och lägger sedan in raderna.
6. Spara konfigurationen om den ska återanvändas.

För API- och kontraktstester går du vidare till **Test Intelligence**, importerar
ett JSON-baserat OpenAPI- eller JSON Schema-dokument och väljer vilka testfall
eller exportformat som ska skapas.

## API

Den publika genereringsendpointen finns på:

```text
POST /api/public/generate
```

Endpointen kräver en giltig API-nyckel i `x-api-key` eller som Bearer-token.
API-nycklar skapas och återkallas från **API & Integrations**.

Exempel:

```bash
curl -X POST "http://localhost:5173/api/public/generate" \
  -H "Content-Type: application/json" \
  -H "x-api-key: df_live_<din-nyckel>" \
  -d '{
    "category": "personal",
    "count": 25,
    "country": "SE",
    "language": "sv",
    "format": "json",
    "seed": 42
  }'
```

Stödda parametrar är `category`, `count`, `country`, `language`,
`format`, `seed` och `relational`. `count` är begränsat till 1–1 000
poster per anrop. API-format är `json`, `csv`, `xml` och `sql`.

## Projektstruktur

```text
src/
├── components/              Återanvändbara React-komponenter och UI
├── integrations/supabase/   Klienter, autentisering och serverintegration
├── lib/generator/            Generatorer, konfigurationer och exportörer
├── lib/test-intelligence/   QA-flöden, kontrakt och testartefakter
├── routes/                   TanStack Start-rutter och API-endpoints
└── test/                     Vitest- och Testing Library-tester
drizzle/                     Databasschema och migrationsfiler
public/                      Statiska tillgångar
```

## Teknikstack

- React 19 och TypeScript
- TanStack Start, TanStack Router och Vite
- Tailwind CSS och Radix UI/shadcn-inspirerade komponenter
- Supabase för autentisering och molndata
- Drizzle ORM för databaskonfiguration
- Vitest och Testing Library för tester
- `xlsx` för Excel-export

## Kommandon

| Kommando | Beskrivning |
| --- | --- |
| `npm run dev` | Startar utvecklingsservern |
| `npm run build` | Bygger applikationen för produktion |
| `npm run preview` | Förhandsvisar produktionsbuilden |
| `npm run test` | Kör tester en gång |
| `npm run test:watch` | Kör tester i watch-läge |
| `npm run lint` | Kör ESLint |
| `npm run format` | Formaterar projektet med Prettier |

## Integritet och begränsningar

DataForge är avsiktligt byggt för syntetisk testdata. Generatorn använder
reserverade testvärden där det är relevant och ska inte användas för att
reproducera verkliga personer eller kundregister.

Tänk på att:

- syntetisk data inte automatiskt är anonym eller GDPR-kompatibel i alla
  sammanhang,
- sparade dataset och konfigurationer i nuläget kan ligga lokalt i webbläsaren,
- Test Intelligence importerar JSON lokalt; YAML och externa OpenAPI `$ref`
  hämtas inte,
- exporterade API-tester kräver en egen endpoint och egna secrets,
- fälttäckning inte är samma sak som kod- eller funktionstäckning.

## Roadmap

Se [roadmap.md](./roadmap.md) för prioriterade förbättringar. Nästa större
områden är bland annat YAML- och response-schema-stöd, starkare
referensintegritet, CLI/pipeline-stöd och förbättrade API-kvoter.

## Licens

Ingen öppen licens är angiven ännu. Fastställ licens och användningsvillkor
innan projektet distribueras externt.
