import { isChaosConfig } from "@/lib/generator/quality";
import {
  GENERATOR_CATEGORY_IDS,
  type FieldType,
  type GeneratorConfig,
} from "@/lib/generator/types";

export type ScenarioStatus = "draft" | "passed" | "failed" | "blocked";
export type BugPriority = "low" | "medium" | "high" | "critical";
export type BugStatus = "open" | "in_progress" | "fixed" | "retest";
export type ApiMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export interface TestScenario {
  id: string;
  title: string;
  description: string;
  preconditions: string;
  steps: string[];
  expectedResults: string;
  actualResults: string;
  status: ScenarioStatus;
  datasetId: string | null;
  seed: number;
  updatedAt: string;
}

export interface BugReport {
  id: string;
  title: string;
  description: string;
  environment: string;
  expectedResult: string;
  actualResult: string;
  reproductionSteps: string[];
  priority: BugPriority;
  status: BugStatus;
  datasetId: string | null;
  seed: number;
  config: GeneratorConfig;
  evidence?: Array<{
    id: string;
    name: string;
    mimeType: string;
    size: number;
    dataUrl: string;
    addedAt: string;
  }>;
  updatedAt: string;
}

export interface ApiFixture {
  id: string;
  name: string;
  input: ApiSimulationInput;
  createdAt: string;
  updatedAt: string;
}

export interface ApiSimulationInput {
  method: ApiMethod;
  endpoint: string;
  requestHeaders: string;
  responseHeaders: string;
  requestBody: string;
  statusCode: number;
  delayMs: number;
  responseBody: string;
}

export interface ApiSimulationResult {
  method: ApiMethod;
  endpoint: string;
  statusCode: number;
  delayMs: number;
  requestHeaders: Record<string, string>;
  responseHeaders: Record<string, string>;
  requestBody: string;
  requestJsonValid: boolean;
  responseBody: string;
  responseJsonValid: boolean;
}

const SCENARIOS_KEY = "dataforge:test_intelligence:scenarios:v1";
const BUGS_KEY = "dataforge:test_intelligence:bugs:v1";
const API_FIXTURES_KEY = "dataforge:test_intelligence:api_fixtures:v1";
export const SIMULATED_STATUS_CODES = [
  200, 201, 204, 400, 401, 403, 404, 409, 422, 429, 500, 503,
] as const;

export type E2ETemplate = "auto" | "login" | "registration" | "checkout" | "crud" | "custom";

export interface E2EFlowDraft {
  title: string;
  description: string;
  preconditions: string;
  steps: string[];
  expectedResults: string;
}

export function generateE2EFlow(
  prompt: string,
  template: E2ETemplate,
  language: "sv" | "en" = "en",
): E2EFlowDraft {
  const goal = prompt.replace(/\s+/g, " ").trim();
  const normalized = goal.toLowerCase();
  const isSwedish = language === "sv";

  if (!goal) {
    const emptyDrafts: Record<E2ETemplate, E2EFlowDraft> = isSwedish
      ? {
          login: {
            title: "E2E: Inloggning",
            description: "Verifierar ett komplett inloggningsflöde.",
            preconditions: "Testmiljön är startad och ett aktivt syntetiskt konto finns.",
            steps: [
              "Öppna inloggningssidan.",
              "Ange giltiga syntetiska kontouppgifter.",
              "Skicka in formuläret.",
              "Vänta tills sessionen etablerats.",
              "Öppna målsidan.",
            ],
            expectedResults:
              "Användaren är inloggad, rätt skyddad vy visas och sessionen förblir aktiv.",
          },
          registration: {
            title: "E2E: Registrering",
            description: "Verifierar registreringsflödet från formulär till konto.",
            preconditions:
              "Registreringssidan är tillgänglig och syntetiska uppgifter kan användas.",
            steps: [
              "Öppna registreringssidan.",
              "Fyll i formuläret med syntetiska uppgifter.",
              "Acceptera eventuella villkor.",
              "Skicka formuläret.",
              "Verifiera bekräftelse eller startvy.",
            ],
            expectedResults:
              "Ett nytt syntetiskt konto skapas, användaren når avsedd bekräftelse eller startvy och inga riktiga personuppgifter används.",
          },
          checkout: {
            title: "E2E: Kassa och köp",
            description: "Verifierar köp från produktval till orderbekräftelse.",
            preconditions:
              "Produkterna finns i lager och en syntetisk betalningsmetod är tillgänglig.",
            steps: [
              "Öppna produktlistan.",
              "Välj en produkt.",
              "Lägg produkten i kundvagnen.",
              "Verifiera antal och totalsumma.",
              "Fyll i syntetiska uppgifter.",
              "Bekräfta beställningen.",
            ],
            expectedResults:
              "Ordern skapas med konsekvent antal, pris och totalsumma, lagersaldot uppdateras och en bekräftelse visas.",
          },
          crud: {
            title: "E2E: Skapa, ändra och ta bort",
            description: "Verifierar objektets fulla livscykel.",
            preconditions: "Användaren har behörighet att hantera syntetiska objekt.",
            steps: [
              "Öppna objektlistan.",
              "Skapa ett objekt.",
              "Verifiera att objektet visas.",
              "Ändra ett fält och spara.",
              "Verifiera ändringen.",
              "Ta bort objektet.",
              "Verifiera borttagningen.",
            ],
            expectedResults:
              "Skapande, ändring och borttagning ger konsekventa data i listan och detaljvyn utan oväntade fel.",
          },
          custom: {
            title: "E2E: Anpassat användarflöde",
            description: "Beskriv målet för att skapa ett specifikt E2E-flöde.",
            preconditions: "Testmiljön är startad och användaren har nödvändig behörighet.",
            steps: [
              "Öppna applikationen.",
              "Navigera till målets startpunkt.",
              "Genomför huvudåtgärden med syntetiska data.",
              "Verifiera resultatet i användargränssnittet.",
            ],
            expectedResults:
              "Målåtgärden slutförs, avsedd sida eller status visas och inga oväntade fel uppstår.",
          },
          auto: {
            title: "E2E: Anpassat användarflöde",
            description: "Målet analyseras automatiskt från beskrivningen.",
            preconditions: "Testmiljön är startad och användaren har nödvändig behörighet.",
            steps: [
              "Öppna applikationen.",
              "Navigera till målets startpunkt.",
              "Genomför huvudåtgärden med syntetiska data.",
              "Verifiera resultatet i användargränssnittet.",
            ],
            expectedResults:
              "Målåtgärden slutförs, avsedd sida eller status visas och inga oväntade fel uppstår.",
          },
        }
      : {
          login: {
            title: "E2E: Login",
            description: "Verifies a complete sign-in journey.",
            preconditions:
              "The test environment is running and an active synthetic account exists.",
            steps: [
              "Open the sign-in page.",
              "Enter valid synthetic credentials.",
              "Submit the form.",
              "Wait until the session is established.",
              "Open the destination page.",
            ],
            expectedResults:
              "The user is authenticated, the intended protected view is shown, and the session remains active.",
          },
          registration: {
            title: "E2E: Registration",
            description: "Verifies registration from form to account.",
            preconditions: "Registration is available and synthetic values can be used.",
            steps: [
              "Open the registration page.",
              "Complete the form with synthetic values.",
              "Accept any terms.",
              "Submit the form.",
              "Verify the confirmation or start view.",
            ],
            expectedResults:
              "A new synthetic account is created, the user reaches the intended confirmation or start view, and no real personal data is used.",
          },
          checkout: {
            title: "E2E: Checkout and purchase",
            description: "Verifies purchase from product selection to confirmation.",
            preconditions: "Products are available and a synthetic payment method is configured.",
            steps: [
              "Open the product catalog.",
              "Select a product.",
              "Add it to the cart.",
              "Verify quantity and total.",
              "Enter synthetic details.",
              "Confirm the order.",
            ],
            expectedResults:
              "The order is created with consistent quantity, price and total, inventory updates, and confirmation is shown.",
          },
          crud: {
            title: "E2E: Create, update and delete",
            description: "Verifies the complete object lifecycle.",
            preconditions: "The user has permission to manage synthetic objects.",
            steps: [
              "Open the object list.",
              "Create an object.",
              "Verify it appears.",
              "Change a field and save.",
              "Verify the change.",
              "Delete the object.",
              "Verify deletion.",
            ],
            expectedResults:
              "Create, update and delete operations show consistent data in list and detail views without unexpected errors.",
          },
          custom: {
            title: "E2E: Custom user journey",
            description: "Describe the goal to create a specific E2E flow.",
            preconditions:
              "The test environment is running and the user has the required permissions.",
            steps: [
              "Open the application.",
              "Navigate to the goal's starting point.",
              "Complete the main action using synthetic data.",
              "Verify the result in the interface.",
            ],
            expectedResults:
              "The target action completes, the intended page or status is shown, and no unexpected errors occur.",
          },
          auto: {
            title: "E2E: Custom user journey",
            description: "The goal is analyzed automatically from the description.",
            preconditions:
              "The test environment is running and the user has the required permissions.",
            steps: [
              "Open the application.",
              "Navigate to the goal's starting point.",
              "Complete the main action using synthetic data.",
              "Verify the result in the interface.",
            ],
            expectedResults:
              "The target action completes, the intended page or status is shown, and no unexpected errors occur.",
          },
        };
    return emptyDrafts[template];
  }

  const address = /(address|adress|leveransadress|shipping|delivery)/i.test(normalized);
  const profile = /(profile|profil|account|konto|användar|user)/i.test(normalized);
  const login = /(logga(?:r)?\s+in|login|sign\s+in|autentiser)/i.test(normalized);
  const register = /(registrera|registration|sign\s+up|create\s+account)/i.test(normalized);
  const checkout = /(checkout|kassa|köp|purchase|betala|order|beställ)/i.test(normalized);
  const remove = /(ta\s+bort|radera|delete|remove)/i.test(normalized);
  const update = /(ändra|uppdater|update|edit|change)/i.test(normalized);
  const create = /(skapa|create|lägg\s+till|add\s+)/i.test(normalized);

  if (isSwedish) {
    let title: string;
    let description: string;
    let preconditions: string;
    let steps: string[];
    let expectedResults: string;

    if (address && profile) {
      title = "E2E: Uppdatera leveransadress i profilen";
      description =
        "Målet är att ändra den lagrade leveransadressen till ett nytt syntetiskt värde och verifiera att ändringen blir beständig.";
      preconditions =
        "Användaren är inloggad i ett testkonto. Profilen innehåller en befintlig syntetisk eller tom leveransadress.";
      steps = [
        "Öppna applikationen och logga in med det syntetiska testkontot.",
        "Navigera till Min profil eller Kontoinställningar.",
        "Öppna avsnittet för leveransadress.",
        "Ersätt den befintliga adressen med tydligt avgränsade syntetiska värden.",
        "Spara adressändringen och vänta på bekräftelse.",
        "Ladda om profilsidan och kontrollera att den nya adressen visas överallt.",
      ];
      expectedResults = `Efter genomförandet är den nya syntetiska leveransadressen sparad på användarens konto. Ett tydligt sparat eller uppdaterat tillstånd visas i gränssnittet, adressen återstår efter omladdning, sessionen är kvar inloggad och inga riktiga personuppgifter, valideringsfel eller oväntade felmeddelanden förekommer. Målets detaljer: "${goal.slice(0, 240)}".`;
    } else if (login) {
      title = "E2E: Logga in och öppna rätt skyddad vy";
      description =
        "Målet är att autentisera ett syntetiskt konto och verifiera vart användaren navigerar efter lyckad inloggning.";
      preconditions =
        "Ett aktivt syntetiskt konto finns och inloggningssidan är nåbar i testmiljön.";
      steps = [
        "Öppna applikationens inloggningssida.",
        "Ange ett giltigt syntetiskt användarnamn och lösenord.",
        "Skicka in inloggningsformuläret.",
        "Vänta på att autentisering och session har slutförts.",
        "Kontrollera målvyn som anges i behovet.",
      ];
      expectedResults = `Användaren är autentiserad, sessionen är aktiv och rätt sida visas efter inloggningen. Navigering, behörighet och användarinformation ska vara konsekventa utan oväntade fel. Målets detaljer: "${goal.slice(0, 240)}".`;
    } else if (register) {
      title = "E2E: Registrera ett syntetiskt konto";
      description =
        "Målet är att skapa ett nytt konto och verifiera den efterföljande bekräftelse- eller startvyn.";
      preconditions =
        "Registreringsflödet är öppet i testmiljön och syntetiska e-postadresser kan användas.";
      steps = [
        "Öppna registreringssidan.",
        "Fyll i formuläret med tydligt syntetiska uppgifter.",
        "Acceptera eventuella villkor.",
        "Skicka registreringen.",
        "Slutför eventuell verifieringsåtgärd.",
        "Kontrollera avsedd bekräftelse- eller startvy.",
      ];
      expectedResults = `Kontot skapas utan riktiga personuppgifter och användaren når den avsedda nästa vy. Registrerade uppgifter ska vara konsistenta, dubbel registrering eller ogiltiga värden får inte godtas och inga oväntade fel får visas. Målets detaljer: "${goal.slice(0, 240)}".`;
    } else if (checkout) {
      title = "E2E: Slutför köp från kundvagn till bekräftelse";
      description = "Målet är att verifiera hela köpflödet och att orderdata blir konsekventa.";
      preconditions =
        "Produkter finns i lager, kundvagnen fungerar och testmiljön använder syntetiska betalningsvärden.";
      steps = [
        "Öppna produktlistan.",
        "Välj rätt produkt.",
        "Lägg produkten i kundvagnen.",
        "Verifiera antal, pris och totalsumma.",
        "Fyll i syntetiska leverans- och betalningsuppgifter.",
        "Bekräfta beställningen.",
        "Öppna och verifiera orderbekräftelsen.",
      ];
      expectedResults = `Målhändelsen är att en order skapas och bekräftas med konsekvent antal, pris, totalsumma och leveransdata. Eventuell lagerändring ska stämma, inga riktiga betalningsuppgifter får användas och bekräftelsesidan ska visas utan oväntade fel. Målets detaljer: "${goal.slice(0, 240)}".`;
    } else if (remove) {
      title = "E2E: Ta bort objekt och verifiera borttagningen";
      description =
        "Målet är att ta bort ett specifikt syntetiskt objekt och säkerställa att lagring och vy är konsekventa.";
      preconditions =
        "Användaren har behörighet att ta bort objekt och ett syntetiskt objekt finns i testmiljön.";
      steps = [
        "Öppna objektlistan.",
        "Välj rätt syntetiskt objekt.",
        "Öppna borttagningsåtgärden.",
        "Bekräfta borttagningen.",
        "Uppdatera eller ladda om listan.",
        "Verifiera att objektet inte längre finns.",
      ];
      expectedResults = `Det valda objektet är borttaget enligt avsedd permanent eller mjuk borttagning. Det försvinner från listan, relaterad data förblir konsekvent och användaren får tydlig bekräftelse utan oväntade fel. Målets detaljer: "${goal.slice(0, 240)}".`;
    } else if (update) {
      title = "E2E: Uppdatera syntetisk information i rätt vy";
      description =
        "Målet är att ändra endast det eller de fält som beskrivs och verifiera att ändringen sparas.";
      preconditions =
        "Användaren har behörighet att ändra objektet och ett befintligt syntetiskt objekt finns.";
      steps = [
        "Öppna sidan som visar objektet.",
        "Välj eller navigera till objektet.",
        "Öppna redigeringsläget.",
        "Ändra endast relevanta fält med syntetiska testvärden.",
        "Spara ändringen.",
        "Ladda om eller återgå till detaljvyn och verifiera det nya värdet.",
      ];
      expectedResults = `Endast avsedd data har ändrats, ändringen är sparad och kvarstår efter omladdning, övriga fält förblir oförändrade och användaren ser ingen oväntad felmeddelning. Målets detaljer: "${goal.slice(0, 240)}".`;
    } else if (create) {
      title = "E2E: Skapa och verifiera ett syntetiskt objekt";
      description =
        "Målet är att skapa ett nytt objekt med endast syntetiska data och verifiera hur det visas i gränssnittet.";
      preconditions = "Användaren har behörighet att skapa objekt och testmiljön är åtkomlig.";
      steps = [
        "Öppna sidan för att skapa objekt.",
        "Fyll i relevanta fält med syntetiska testvärden.",
        "Skicka eller spara objektet.",
        "Navigera till listan eller detaljvyn.",
        "Kontrollera att objektet och dess data visas korrekt.",
      ];
      expectedResults = `Det nya objektet skapas med konsekvent syntetisk data, visas i avsedd vy eller lista och kan återläsas. Inga riktiga personuppgifter eller oväntade fel får förekomma. Målets detaljer: "${goal.slice(0, 240)}".`;
    } else {
      title = `E2E: ${goal.slice(0, 80).replace(/[.!?]+$/, "")}`;
      description =
        "Målet har analyserats från användarens beskrivning och separerats till navigering, åtgärd och verifiering.";
      preconditions =
        "Testmiljön är startad, användaren har nödvändig behörighet och relevanta syntetiska data finns tillgängliga.";
      steps = [
        "Öppna applikationen och navigera till den vy som målet omfattar.",
        `Genomför huvudmålet: ${goal.slice(0, 240)}.`,
        "Kontrollera att gränssnitt och relaterad data uppdateras.",
        "Ladda om eller öppna detaljvyn och verifiera slutläget.",
      ];
      expectedResults = `Målhändelsen är helt genomförd och avsedd data eller status är synlig i den avsedda vyn. Slutläget ska vara konsekvent efter omladdning och inga oväntade fel, behörighetsproblem eller dataförluster får uppstå. Målets detaljer: "${goal.slice(0, 240)}".`;
    }

    return { title, description, preconditions, steps, expectedResults };
  }

  let title: string;
  let description: string;
  let preconditions: string;
  let steps: string[];
  let expectedResults: string;

  if (address && profile) {
    title = "E2E: Update delivery address in the profile";
    description =
      "The goal is to change the stored delivery address to a new synthetic value and verify that it remains saved.";
    preconditions =
      "The user is signed in to a test account. The profile contains an existing synthetic or empty delivery address.";
    steps = [
      "Open the application and sign in with the synthetic test account.",
      "Navigate to My Profile or Account Settings.",
      "Open the delivery address section.",
      "Replace the existing address with clearly synthetic test values.",
      "Save the address change and wait for confirmation.",
      "Reload the profile and verify that the new address is displayed consistently.",
    ];
    expectedResults = `After completion, the new synthetic delivery address is saved to the account. A clear saved or updated state is shown, the address remains after reload, the session stays authenticated, and no real personal data, validation errors, or unexpected errors occur. Goal details: "${goal.slice(0, 240)}".`;
  } else if (login) {
    title = "E2E: Sign in and reach the protected destination";
    description =
      "The goal is to authenticate a synthetic account and verify the page reached after successful sign-in.";
    preconditions =
      "An active synthetic account exists and the sign-in page is available in the test environment.";
    steps = [
      "Open the application's sign-in page.",
      "Enter valid synthetic credentials.",
      "Submit the sign-in form.",
      "Wait until authentication and the session are established.",
      "Check the destination view specified by the goal.",
    ];
    expectedResults = `The user is authenticated, the session is active, and the correct page is shown after sign-in. Navigation, permissions, and user information must remain consistent without unexpected errors. Goal details: "${goal.slice(0, 240)}".`;
  } else if (register) {
    title = "E2E: Register a synthetic account";
    description =
      "The goal is to create a new account and verify the resulting confirmation or start view.";
    preconditions =
      "Registration is available in the test environment and synthetic email values can be used.";
    steps = [
      "Open the registration page.",
      "Complete the form with clearly synthetic values.",
      "Accept any terms.",
      "Submit the registration.",
      "Complete any verification action.",
      "Check the intended confirmation or start view.",
    ];
    expectedResults = `The account is created without real personal data and the user reaches the intended next view. Stored values must be consistent, duplicate or invalid values must not be accepted, and no unexpected errors may appear. Goal details: "${goal.slice(0, 240)}".`;
  } else if (checkout) {
    title = "E2E: Complete checkout and confirm the order";
    description = "The goal is to verify the complete purchase flow and consistency of order data.";
    preconditions =
      "Products are in stock, the cart works, and the test environment uses synthetic payment values.";
    steps = [
      "Open the product catalog.",
      "Select the correct product.",
      "Add the product to the cart.",
      "Verify quantity, price, and total.",
      "Enter synthetic delivery and payment details.",
      "Confirm the order.",
      "Open and verify the order confirmation.",
    ];
    expectedResults = `The order is created and confirmed with consistent quantity, price, total, and delivery data. Any inventory change must match the purchase, no real payment details may be used, and the confirmation view must appear without unexpected errors. Goal details: "${goal.slice(0, 240)}".`;
  } else if (remove) {
    title = "E2E: Delete object and verify removal";
    description =
      "The goal is to delete a specific synthetic object and verify consistent storage and interface state.";
    preconditions =
      "The user has permission to delete objects and a synthetic object exists in the test environment.";
    steps = [
      "Open the object list.",
      "Select the correct synthetic object.",
      "Open the deletion action.",
      "Confirm deletion.",
      "Refresh or reload the list.",
      "Verify that the object is no longer listed.",
    ];
    expectedResults = `The selected object is removed according to the intended permanent or soft-delete behavior. It disappears from the list, related stored data remains consistent, and the user receives clear confirmation without unexpected errors. Goal details: "${goal.slice(0, 240)}".`;
  } else if (update) {
    title = "E2E: Update synthetic information and verify persistence";
    description =
      "The goal is to change only the fields described and verify that the change persists.";
    preconditions =
      "The user has permission to edit the object and an existing synthetic object is available.";
    steps = [
      "Open the page that shows the object.",
      "Select or navigate to the object.",
      "Open edit mode.",
      "Change only relevant fields using synthetic test values.",
      "Save the change.",
      "Reload or reopen the detail view and verify the new value.",
    ];
    expectedResults = `Only the intended data has changed, the change is saved and remains after reload, unrelated fields remain unchanged, and no unexpected validation or error message appears. Goal details: "${goal.slice(0, 240)}".`;
  } else if (create) {
    title = "E2E: Create and verify a synthetic object";
    description =
      "The goal is to create a new object using synthetic data and verify how it appears in the interface.";
    preconditions =
      "The user has permission to create objects and the test environment is accessible.";
    steps = [
      "Open the create-object page.",
      "Complete relevant fields with synthetic test values.",
      "Submit or save the object.",
      "Navigate to the list or detail view.",
      "Check that the object and stored data are displayed correctly.",
    ];
    expectedResults = `The new object is created with consistent synthetic data, appears in the intended view or list, and can be read back. No real personal data or unexpected error may occur. Goal details: "${goal.slice(0, 240)}".`;
  } else {
    title = `E2E: ${goal.slice(0, 80).replace(/[.!?]+$/, "")}`;
    description =
      "The goal was analyzed from the user's description and separated into navigation, action, and verification.";
    preconditions =
      "The test environment is running, the user has the required permissions, and relevant synthetic data is available.";
    steps = [
      "Open the application and navigate to the view covered by the goal.",
      `Complete the main goal: ${goal.slice(0, 240)}.`,
      "Check that interface and related data update.",
      "Reload or reopen the detail view and verify the final state.",
    ];
    expectedResults = `The described goal is completed and the target data or status is saved or visible in the intended view. The final state remains consistent after reload and no unexpected error, permission issue, or data loss occurs. Goal details: "${goal.slice(0, 240)}".`;
  }

  return { title, description, preconditions, steps, expectedResults };
}

export interface LocalAIOptions {
  enabled: boolean;
  baseUrl: string;
  model: string;
}

export async function generateE2EFlowWithLocalAI(
  prompt: string,
  template: E2ETemplate,
  language: "sv" | "en",
  options: LocalAIOptions,
): Promise<E2EFlowDraft> {
  const fallback = generateE2EFlow(prompt, template, language);
  if (!options.enabled || !prompt.trim()) return fallback;

  const baseUrl = options.baseUrl.trim().replace(/\/$/, "");
  if (!baseUrl || !options.model.trim()) return fallback;

  const systemPrompt =
    language === "sv"
      ? "Du är en svensk QA-analytiker. Skapa ett komplett, detaljerat E2E-testutkast. Returnera endast giltig JSON med exakt dessa nycklar: title, description, preconditions, steps, expectedResults. Beskriv en realistisk användarresa, använd INTE generiska eller upprepade formuleringar, steg ska vara konkreta användaråtgärder, och förväntat resultat ska vara mycket detaljerat och verifierbart. Använd syntetiska testdata."
      : "You are a QA analyst. Create a complete, detailed E2E test draft. Return only valid JSON with exactly these keys: title, description, preconditions, steps, expectedResults. Describe a realistic user journey, do not repeat generic phrases, steps must be concrete user actions, and expected results must be highly detailed and verifiable. Use synthetic test data.";

  try {
    const response = await fetch(`${baseUrl}/api/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: options.model.trim(),
        prompt: `${systemPrompt}\n\nGoal: ${prompt.trim()}\nFlow type hint: ${template}\nLanguage: ${language === "sv" ? "Swedish" : "English"}`,
        stream: false,
        format: "json",
        options: { temperature: 0.2 },
      }),
    });
    if (!response.ok) throw new Error(`Local AI returned HTTP ${response.status}.`);
    const result = (await response.json()) as { response?: string };
    if (!result.response) throw new Error("Local AI returned no draft.");

    const parsed = JSON.parse(result.response) as Partial<E2EFlowDraft>;
    if (
      typeof parsed.title !== "string" ||
      typeof parsed.description !== "string" ||
      typeof parsed.preconditions !== "string" ||
      !Array.isArray(parsed.steps) ||
      !parsed.steps.every((step) => typeof step === "string") ||
      typeof parsed.expectedResults !== "string"
    ) {
      throw new Error("Local AI returned an invalid draft.");
    }

    const steps = parsed.steps
      .map((step) => step.trim())
      .filter(Boolean)
      .slice(0, 20);
    if (
      !parsed.title.trim() ||
      !parsed.description.trim() ||
      steps.length < 2 ||
      !parsed.expectedResults.trim()
    ) {
      throw new Error("Local AI draft is incomplete.");
    }

    return {
      title: parsed.title.trim().slice(0, 120),
      description: parsed.description.trim().slice(0, 600),
      preconditions: parsed.preconditions.trim().slice(0, 600),
      steps,
      expectedResults: parsed.expectedResults.trim().slice(0, 1200),
    };
  } catch {
    return fallback;
  }
}

export function serializeScenarioAsPlaywright(
  scenario: TestScenario,
  baseUrl: string,
  language: "sv" | "en" = "en",
): string {
  const quote = (value: string) => JSON.stringify(value);
  const safeUrl = baseUrl.trim().replace(/\/$/, "") || "http://127.0.0.1:3000";
  const comments = scenario.steps.map((step) => `  // ${step.replace(/\r?\n/g, " ")}`).join("\n");
  const heading = language === "sv" ? "E2E-flöde" : "E2E journey";
  return `import { test, expect } from '@playwright/test';

 test.describe(${quote(scenario.title)}, () => {
  test(${quote(`${heading}: ${scenario.title}`)}, async ({ page }) => {
    await page.goto(${quote(safeUrl)});
${comments}

    // Scenario steps are placeholders; use application-specific stable locators instead of CSS text or fragile indexes.
    await expect(page).toHaveURL(/.+/);

    // Expected: ${scenario.expectedResults.replace(/\r?\n/g, " ")}
  });
});
`;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFieldType(value: unknown): value is FieldType {
  return [
    "string",
    "number",
    "date",
    "boolean",
    "email",
    "phone",
    "currency",
    "id",
    "json",
  ].includes(String(value));
}

export function isGeneratorConfig(value: unknown): value is GeneratorConfig {
  if (
    !isObject(value) ||
    (value["chaos"] !== undefined && !isChaosConfig(value["chaos"])) ||
    !GENERATOR_CATEGORY_IDS.includes(value["category"] as GeneratorConfig["category"])
  )
    return false;
  const fieldTypesValid =
    Array.isArray(value["fields"]) &&
    value["fields"].every(
      (field) =>
        isObject(field) &&
        typeof field["key"] === "string" &&
        typeof field["labelSv"] === "string" &&
        typeof field["labelEn"] === "string" &&
        isFieldType(field["type"]) &&
        (field["customName"] === undefined || typeof field["customName"] === "string") &&
        typeof field["enabled"] === "boolean" &&
        typeof field["required"] === "boolean",
    );
  const customFieldsValid =
    Array.isArray(value["customFields"]) &&
    value["customFields"].every(
      (field) =>
        isObject(field) &&
        typeof field["id"] === "string" &&
        typeof field["name"] === "string" &&
        Array.isArray(field["values"]) &&
        field["values"].every((item) => typeof item === "string"),
    );
  const relational = value["relational"];
  const genderDistribution = value["genderDistribution"];
  const relationalValid =
    isObject(relational) &&
    typeof relational["enabled"] === "boolean" &&
    Number.isInteger(relational["ordersPerCustomer"]) &&
    Number.isInteger(relational["transactionsPerOrder"]);
  const genderDistributionValid =
    isObject(genderDistribution) &&
    Number.isFinite(genderDistribution["female"]) &&
    Number.isFinite(genderDistribution["male"]) &&
    Number.isFinite(genderDistribution["nonbinary"]);
  return (
    typeof value["count"] === "number" &&
    typeof value["ageMin"] === "number" &&
    typeof value["ageMax"] === "number" &&
    typeof value["numMin"] === "number" &&
    typeof value["numMax"] === "number" &&
    typeof value["seed"] === "number" &&
    typeof value["nullPercentage"] === "number" &&
    typeof value["duplicatePercentage"] === "number" &&
    Number.isInteger(value["count"]) &&
    value["count"] >= 1 &&
    value["count"] <= 5000 &&
    Number.isFinite(value["ageMin"]) &&
    Number.isFinite(value["ageMax"]) &&
    value["ageMin"] <= value["ageMax"] &&
    Number.isFinite(value["numMin"]) &&
    Number.isFinite(value["numMax"]) &&
    value["numMin"] <= value["numMax"] &&
    Number.isInteger(value["seed"]) &&
    Number.isFinite(value["nullPercentage"]) &&
    value["nullPercentage"] >= 0 &&
    value["nullPercentage"] <= 100 &&
    Number.isFinite(value["duplicatePercentage"]) &&
    value["duplicatePercentage"] >= 0 &&
    value["duplicatePercentage"] <= 100 &&
    ["SE", "NO", "DK", "FI", "DE", "GB", "US"].includes(String(value["country"])) &&
    ["sv", "en"].includes(String(value["language"])) &&
    ["random", "female", "male", "nonbinary", "custom"].includes(String(value["genderMode"])) &&
    genderDistributionValid &&
    ["standard", "fruit-flower"].includes(String(value["nameStyle"])) &&
    typeof value["dateStart"] === "string" &&
    typeof value["dateEnd"] === "string" &&
    ["basic", "standard", "enterprise"].includes(String(value["complexity"])) &&
    ["deterministic", "balanced", "high"].includes(String(value["randomization"])) &&
    fieldTypesValid &&
    customFieldsValid &&
    relationalValid &&
    typeof value["tableName"] === "string"
  );
}

function readList<T>(key: string, isItem: (value: unknown) => value is T): T[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed) || !parsed.every(isItem)) {
      throw new Error("Stored work items have an invalid shape.");
    }
    return parsed;
  } catch (error) {
    throw new Error(
      `Could not load saved test work: ${error instanceof Error ? error.message : "unknown storage error"}`,
    );
  }
}

function writeList<T>(key: string, values: T[]): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(values));
  } catch (error) {
    throw new Error(
      `Could not save test work: ${error instanceof Error ? error.message : "browser storage is unavailable"}`,
    );
  }
}

function isScenario(value: unknown): value is TestScenario {
  return (
    isObject(value) &&
    typeof value["id"] === "string" &&
    typeof value["title"] === "string" &&
    typeof value["description"] === "string" &&
    typeof value["preconditions"] === "string" &&
    Array.isArray(value["steps"]) &&
    value["steps"].every((step) => typeof step === "string") &&
    typeof value["expectedResults"] === "string" &&
    typeof value["actualResults"] === "string" &&
    ["draft", "passed", "failed", "blocked"].includes(String(value["status"])) &&
    (value["datasetId"] === null || typeof value["datasetId"] === "string") &&
    typeof value["seed"] === "number" &&
    typeof value["updatedAt"] === "string"
  );
}

function isBugReport(value: unknown): value is BugReport {
  return (
    isObject(value) &&
    typeof value["id"] === "string" &&
    typeof value["title"] === "string" &&
    typeof value["description"] === "string" &&
    typeof value["environment"] === "string" &&
    typeof value["expectedResult"] === "string" &&
    typeof value["actualResult"] === "string" &&
    Array.isArray(value["reproductionSteps"]) &&
    value["reproductionSteps"].every((step) => typeof step === "string") &&
    ["low", "medium", "high", "critical"].includes(String(value["priority"])) &&
    ["open", "in_progress", "fixed", "retest"].includes(String(value["status"])) &&
    (value["datasetId"] === null || typeof value["datasetId"] === "string") &&
    typeof value["seed"] === "number" &&
    isGeneratorConfig(value["config"]) &&
    typeof value["updatedAt"] === "string"
  );
}

function isApiFixture(value: unknown): value is ApiFixture {
  if (!isObject(value) || !isObject(value["input"])) return false;
  const input = value["input"];
  return (
    typeof value["id"] === "string" &&
    typeof value["name"] === "string" &&
    ["GET", "POST", "PUT", "PATCH", "DELETE"].includes(String(input["method"])) &&
    typeof input["endpoint"] === "string" &&
    typeof input["requestHeaders"] === "string" &&
    typeof input["responseHeaders"] === "string" &&
    typeof input["requestBody"] === "string" &&
    typeof input["statusCode"] === "number" &&
    typeof input["delayMs"] === "number" &&
    typeof input["responseBody"] === "string" &&
    typeof value["createdAt"] === "string" &&
    typeof value["updatedAt"] === "string"
  );
}

export function loadScenarios(): TestScenario[] {
  return readList(SCENARIOS_KEY, isScenario);
}

export function saveScenarios(scenarios: TestScenario[]): void {
  writeList(SCENARIOS_KEY, scenarios);
}

export function loadBugReports(): BugReport[] {
  return readList(BUGS_KEY, isBugReport);
}

export function saveBugReports(reports: BugReport[]): void {
  writeList(BUGS_KEY, reports);
}

export function loadApiFixtures(): ApiFixture[] {
  return readList(API_FIXTURES_KEY, isApiFixture);
}

export function saveApiFixtures(fixtures: ApiFixture[]): void {
  writeList(API_FIXTURES_KEY, fixtures);
}

export function createWorkItemId(prefix: "scenario" | "bug"): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function parseHeaders(source: string): Record<string, string> {
  const entries: Array<[string, string]> = [];
  for (const [index, rawLine] of source.split(/\r?\n/).entries()) {
    const line = rawLine.trim();
    if (!line) continue;
    const separator = line.indexOf(":");
    if (separator <= 0)
      throw new Error(`Header line ${index + 1} must use the format Name: value.`);
    const name = line.slice(0, separator).trim();
    const value = line.slice(separator + 1).trim();
    if (!/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(name)) {
      throw new Error(`Header name on line ${index + 1} is invalid.`);
    }
    entries.push([name, value]);
  }
  return Object.fromEntries(entries);
}

function isOptionalJsonBody(value: string): boolean {
  if (!value.trim()) return true;
  try {
    JSON.parse(value);
    return true;
  } catch {
    return false;
  }
}

export async function simulateApiResponse(input: ApiSimulationInput): Promise<ApiSimulationResult> {
  const endpoint = input.endpoint.trim();
  if (!["GET", "POST", "PUT", "PATCH", "DELETE"].includes(input.method)) {
    throw new Error("Choose a supported HTTP method.");
  }
  if (!endpoint.startsWith("/") || endpoint.startsWith("//")) {
    throw new Error("Use a local path beginning with /; external URLs are not sent.");
  }
  if (!SIMULATED_STATUS_CODES.some((status) => status === input.statusCode)) {
    throw new Error("Choose a supported response status code.");
  }
  if (!Number.isInteger(input.delayMs) || input.delayMs < 0 || input.delayMs > 5000) {
    throw new Error("Simulated delay must be an integer between 0 and 5000 ms.");
  }
  const requestHeaders = parseHeaders(input.requestHeaders);
  const responseHeaders = parseHeaders(input.responseHeaders);
  if (input.delayMs > 0) {
    await new Promise<void>((resolve) => globalThis.setTimeout(resolve, input.delayMs));
  }
  return {
    method: input.method,
    endpoint,
    statusCode: input.statusCode,
    delayMs: input.delayMs,
    requestHeaders,
    responseHeaders,
    requestBody: input.requestBody,
    requestJsonValid: isOptionalJsonBody(input.requestBody),
    responseBody: input.responseBody,
    responseJsonValid: isOptionalJsonBody(input.responseBody),
  };
}
