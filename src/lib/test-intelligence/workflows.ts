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

export type E2ETemplate = "login" | "registration" | "checkout" | "crud" | "custom";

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
  const cleanPrompt = prompt.trim();
  const normalized = cleanPrompt.toLowerCase();
  const isSwedish = language === "sv";
  let effectiveTemplate = template;
  if (cleanPrompt) {
    const explicitlyLogin = /(logga(?:r)?\s+in|login|sign in|autentiser)/i.test(normalized);
    const explicitlyRegistration = /(registrera|registrering|sign up|create account)/i.test(normalized);
    const explicitlyCheckout = /(checkout|kassa|köp|purchase|betala|beställ)/i.test(normalized);
    const explicitlyCrud = /(skapa|create|ändra|uppdater|update|radera|ta bort|delete|remove)/i.test(normalized);
    if (
      (template === "login" && !explicitlyLogin) ||
      (template === "registration" && !explicitlyRegistration) ||
      (template === "checkout" && !explicitlyCheckout) ||
      (template === "crud" && !explicitlyCrud)
    ) {
      effectiveTemplate = "custom";
    }
  }

  if (effectiveTemplate === "login") {
    return isSwedish
      ? {
          title: "E2E: Inloggning",
          description: "Validerar ett komplett inloggningsflöde med syntetiska kontouppgifter.",
          preconditions: "Testmiljö är startad. Ett aktivt syntetiskt testkonto finns.",
          steps: [
            "Öppna applikationens inloggningssida.",
            "Ange ett giltigt syntetiskt användarnamn och lösenord.",
            "Skicka in formuläret.",
            "Vänta tills sessionen etablerats.",
            "Öppna en skyddad sida.",
          ],
          expectedResults: "Användaren loggas in, landar på rätt startsida och har behörighet till den skyddade sidan.",
        }
      : {
          title: "E2E: Login",
          description: "Validates a complete login journey using synthetic account credentials.",
          preconditions: "The test environment is running. An active synthetic test account exists.",
          steps: [
            "Open the application's sign-in page.",
            "Enter a valid synthetic username and password.",
            "Submit the sign-in form.",
            "Wait until the session is established.",
            "Open a protected page.",
          ],
          expectedResults: "The user is signed in, lands on the correct start page, and can access the protected page.",
        };
  }

  if (effectiveTemplate === "checkout") {
    return isSwedish
      ? {
          title: "E2E: Köpflöde",
          description: "Kontrollerar köp från produktval till bekräftelsesida.",
          preconditions: "En produkt finns i lager och en syntetisk kund finns tillgänglig.",
          steps: [
            "Öppna produktlistan.",
            "Välj en syntetisk produkt.",
            "Lägg produkten i kundvagnen.",
            "Öppna kundvagnen och verifiera totalsumman.",
            "Fyll i leverans- och betalningsuppgifter med testvärden.",
            "Bekräfta beställningen.",
          ],
          expectedResults: "Beställningen skapas, lagersaldot ändras korrekt och användaren ser en bekräftelse.",
        }
      : {
          title: "E2E: Purchase checkout",
          description: "Verifies the purchase journey from product selection to confirmation.",
          preconditions: "A product is in stock and a synthetic customer is available.",
          steps: [
            "Open the product catalog.",
            "Select a synthetic product.",
            "Add the product to the cart.",
            "Open the cart and verify the total.",
            "Enter delivery and payment details using test values.",
            "Confirm the order.",
          ],
          expectedResults: "The order is created, inventory changes correctly, and the user sees a confirmation.",
        };
  }

  if (effectiveTemplate === "registration") {
    return isSwedish
      ? {
          title: "E2E: Registrering",
          description: "Testar en användares registrering från formulär till inloggat läge.",
          preconditions: "E-postsystemet kan verifiera syntetiska adresser eller verifieringssteget är avstängt i testmiljön.",
          steps: [
            "Öppna registreringssidan.",
            "Fyll i syntetisk namn-, e-post- och lösenordsinformation.",
            "Godkänn villkor.",
            "Skicka registreringsformuläret.",
            "Verifiera konto och/eller bekräftelsesida.",
          ],
          expectedResults: "Kontot skapas utan riktiga personuppgifter och användaren når nästa steg i det avsedda flödet.",
        }
      : {
          title: "E2E: Registration",
          description: "Tests account registration from the form to the authenticated state.",
          preconditions: "The mail system can verify synthetic addresses, or verification is disabled in the test environment.",
          steps: [
            "Open the registration page.",
            "Enter synthetic name, email, and password information.",
            "Accept the terms.",
            "Submit the registration form.",
            "Verify the account or confirmation page.",
          ],
          expectedResults: "The account is created without real personal data and the user reaches the intended next state.",
        };
  }

  if (effectiveTemplate === "crud") {
    return isSwedish
      ? {
          title: "E2E: Skapa, ändra och ta bort",
          description: "Validerar hela livscykeln för ett objekt i användargränssnittet.",
          preconditions: "Användaren har behörighet att skapa, ändra och ta bort testobjekt.",
          steps: [
            "Öppna listan över objekt.",
            "Skapa ett objekt med syntetiska värden.",
            "Verifiera att objektet visas i listan.",
            "Öppna objektet och ändra ett synligt fält.",
            "Spara ändringen och verifiera den.",
            "Ta bort objektet.",
            "Verifiera att objektet inte längre finns i listan.",
          ],
          expectedResults: "Skapa-, ändra- och borttagningsoperationerna avslutas korrekt och visar konsekvent data.",
        }
      : {
          title: "E2E: Create, update and delete",
          description: "Validates the complete lifecycle of an object in the user interface.",
          preconditions: "The user has permission to create, update, and delete test objects.",
          steps: [
            "Open the object list.",
            "Create an object using synthetic values.",
            "Verify that the object appears in the list.",
            "Open the object and change a visible field.",
            "Save the change and verify it.",
            "Delete the object.",
            "Verify that the object is no longer in the list.",
          ],
          expectedResults: "Create, update, and delete operations complete correctly and present consistent data.",
        };
  }

  const goal = cleanPrompt.replace(/\s+/g, " ").trim();
  const titleText = goal ? goal.slice(0, 80).replace(/[.!?]+$/, "") : (isSwedish ? "Anpassat användarflöde" : "Custom user journey");
  const titleSummary = titleText.charAt(0).toUpperCase() + titleText.slice(1);

  const addresses = /(address|adress|leveransuppgift|shipping)/i.test(goal);
  const profile = /(profil|profile|konto|account|user|använd)/i.test(goal);
  const login = /(logga in|login|sign in|autentiser)/i.test(goal);
  const register = /(registrera|registrering|sign up|create account)/i.test(goal);
  const checkout = /(checkout|kassa|köp|purchase|betala|beställ)/i.test(goal);
  const deleteGoal = /(radera|ta bort|delete|remove)/i.test(goal);
  const createGoal = /(skapa|create|lägg till|add)/i.test(goal);
  const updateGoal = /(ändra|uppdater|update|edit|change)/i.test(goal);

  if (isSwedish) {
    let steps: string[];
    let preconditions: string;
    let expectedResults: string;

    if (addresses && profile) {
      preconditions = "Användaren är inloggad med ett giltigt syntetiskt konto. Ett befintligt konto eller en befintlig profil innehåller data som kan ändras.";
      steps = [
        "Öppna applikationen och logga in med syntetiska kontouppgifter.",
        "Navigera till kontoinställningar eller användarens profilsida.",
        "Öppna avsnittet för leverans- eller kontaktadress.",
        "Ersätt den befintliga adressen med syntetiska testvärden.",
        "Spara ändringen och vänta tills bekräftelsen visas.",
        "Gå tillbaka till profilsidan eller uppdatera sidan och verifiera den nya adressen.",
      ];
      expectedResults = `Målet är att användaren efter flödet har en uppdaterad syntetisk leveransadress. Sparaåtgärden ska lyckas, den nya adressen ska visas i gränssnittet, ingen riktiga personuppgifter får lämnas, och ingen felmeddelande eller sessionavbrott får uppstå. Originalkravet var: "${goal.slice(0, 240)}".`;
    } else if (login) {
      preconditions = "Testmiljön är startad och ett aktivt syntetiskt konton finns.";
      steps = ["Öppna inloggningssidan.", "Ange giltiga syntetiska kontouppgifter.", "Skicka in inloggningsformuläret.", "Vänta tills autentisering och session är klar.", "Öppna målsidan efter inloggningen."];
      expectedResults = `Målet är att användaren autentiseras och når avsedd skyddad sida. Sessionen ska vara aktiv, rätt användaridentitet ska visas och ingen oväntad felkod ska visas. Originalkravet var: "${goal.slice(0, 240)}".`;
    } else if (register) {
      preconditions = "Registreringsfunktion är tillgänglig i testmiljön och syntetiska e-postadresser kan användas.";
      steps = ["Öppna registreringssidan.", "Fyll i registreringsformuläret med syntetiska uppgifter.", "Godkänn eventuella villkor.", "Skicka formuläret.", "Slutför eventuell e-post- eller bekräftelseåtgärd."];
      expectedResults = `Målet är att ett nytt syntetiskt konto skapas och användaren når den avsedda bekräftelse- eller startvyn. Kontot ska inte innehålla riktiga personuppgifter, och duplicerade eller ogiltiga värden får inte godtas. Originalkravet var: "${goal.slice(0, 240)}".`;
    } else if (checkout) {
      preconditions = "Produkten finns i lager, kundvagnen fungerar och testmiljön har en syntetisk betalningsmetod.";
      steps = ["Öppna produktlistan.", "Välj rätt produkt.", "Lägg produkten i kundvagnen.", "Verifiera kundvagnens antal och totalsumma.", "Fyll i syntetiska leverans- och betalningsuppgifter.", "Bekräfta beställningen.", "Öppna orderbekräftelsen."];
      expectedResults = `Målet är att beställningen skapas korrekt från kundvagnen till bekräftelsen. Antal, pris, summa och leveransuppgifter ska vara konsekventa, lagersaldo ska uppdateras när beställningen genomförs och ingen riktiga betalningsuppgifter får användas. Originalkravet var: "${goal.slice(0, 240)}".`;
    } else if (deleteGoal) {
      preconditions = "Användaren har behörighet att visa och ta bort objekt i testmiljön.";
      steps = ["Öppna listan över objekt.", "Välj det syntetiska objekt som ska tas bort.", "Öppna borttagningsåtgärden.", "Bekräfta borttagningen.", "Verifiera att objektet inte längre visas i listan."];
      expectedResults = `Målet är att det valda objektet tas bort permanent eller enligt avsedd mjukborttagning. Objektet får inte längre visas i den aktuella listan, lagrad eller relationerad data ska vara konsekvent, och inga oväntade fel får uppstå. Originalkravet var: "${goal.slice(0, 240)}".`;
    } else if (updateGoal) {
      preconditions = "Användaren har behörighet att ändra objektet och ett syntetiskt objekt finns i testmiljön.";
      steps = ["Öppna sidan som visar objektet.", "Välj det syntetiska objekt som ska ändras.", "Öppna redigeringsläget.", "Ersätt endast fälten som omfattas av målet med syntetiska värden.", "Spara ändringen.", "Verifiera den nya informationen efter återläsning eller omstart av sidan."];
      expectedResults = `Målet är att den avsedda informationen ändras utan att andra fält påverkas. Ändringen ska sparas, visas konsekvent efter omladdning och inga valideringsfel eller oväntade dataförändringar får uppstå. Originalkravet var: "${goal.slice(0, 240)}".`;
    } else if (createGoal) {
      preconditions = "Användaren har behörighet att skapa objekt och testmiljön är åtkomlig.";
      steps = ["Öppna sidan för att skapa ett nytt objekt.", "Fyll i endast relevanta fält med syntetiska testvärden.", "Skicka eller spara objektet.", "Verifiera att objektet visas i listan eller detaljvyn.", "Kontrollera att sparad information stämmer med det angivna målet."];
      expectedResults = `Målet är att ett korrekt objekt skapas med informationen som angavs i behovet. Objektet ska visas i listan eller detaljvyn, data ska vara konsekvent och inga oväntade fel får uppstå. Originalkravet var: "${goal.slice(0, 240)}".`;
    } else {
      preconditions = "Testmiljön är startad, användaren har nödvändig behörighet och syntetiska data finns tillgängliga.";
      steps = ["Öppna applikationen och navigera till startsidan för målet.", `Utför det angivna målet: ${goal.slice(0, 240)}.`, "Kontrollera att systemstatus och användargränssnitt uppdateras.", "Verifiera resultatet genom att ladda om eller återgå till detaljvyn."];
      expectedResults = `Målet är tydligt: "${goal.slice(0, 240)}". Efter genomförandet ska målhändelsen vara sparad eller synlig i avsedd vy, relaterad data ska vara konsekvent och användaren ska inte möta oväntade fel.`;
    }

    return { title: `E2E: ${titleSummary}`, description: `Målet har analyserats från behovet: ${goal || "Anpassat användarflöde"}`, preconditions, steps, expectedResults };
  }

  let steps: string[];
  let preconditions: string;
  let expectedResults: string;

  if (addresses && profile) {
    preconditions = "The user is signed in with a valid synthetic account. An existing account or profile contains data that can be changed.";
    steps = ["Open the application and sign in with synthetic credentials.", "Navigate to account settings or the user's profile page.", "Open the delivery or contact address section.", "Replace the existing address with synthetic test values.", "Save the change and wait for confirmation.", "Return to or reload the profile and verify the new address."];
    expectedResults = `The goal is for the user to have an updated synthetic delivery address after the flow. The save must succeed, the new address must be visible in the interface, no real personal data may be used, and no error or session loss may occur. Original requirement: "${goal.slice(0, 240)}".`;
  } else if (login) {
    preconditions = "The test environment is running and an active synthetic account exists.";
    steps = ["Open the sign-in page.", "Enter valid synthetic credentials.", "Submit the sign-in form.", "Wait until authentication and the session are established.", "Open the destination page after login."];
    expectedResults = `The goal is for the user to authenticate and reach the intended protected page. The session must be active, the correct user identity must be shown, and no unexpected error code may occur. Original requirement: "${goal.slice(0, 240)}".`;
  } else if (register) {
    preconditions = "Registration is available in the test environment and synthetic email addresses can be used.";
    steps = ["Open the registration page.", "Complete the form with synthetic values.", "Accept any terms.", "Submit the form.", "Complete any email or confirmation action."];
    expectedResults = `The goal is for a new synthetic account to be created and for the user to reach the intended confirmation or start view. The account must not contain real personal data, and duplicate or invalid values must not be accepted. Original requirement: "${goal.slice(0, 240)}".`;
  } else if (checkout) {
    preconditions = "The product is in stock, the cart works, and the test environment has a synthetic payment method.";
    steps = ["Open the product catalog.", "Select the correct product.", "Add the product to the cart.", "Verify the cart quantity and total.", "Enter synthetic delivery and payment details.", "Confirm the order.", "Open the order confirmation."];
    expectedResults = `The goal is for the order to be created correctly from cart to confirmation. Quantity, price, total, and delivery details must be consistent, inventory must update when the order is completed, and no real payment details may be used. Original requirement: "${goal.slice(0, 240)}".`;
  } else if (deleteGoal) {
    preconditions = "The user has permission to view and delete test objects.";
    steps = ["Open the object list.", "Select the synthetic object to remove.", "Open the deletion action.", "Confirm the deletion.", "Verify that the object is no longer listed."];
    expectedResults = `The goal is for the selected object to be removed permanently or according to the intended soft-delete behavior. The object must no longer appear in the current list, related stored data must remain consistent, and no unexpected error may occur. Original requirement: "${goal.slice(0, 240)}".`;
  } else if (updateGoal) {
    preconditions = "The user has permission to edit the object and a synthetic object exists in the test environment.";
    steps = ["Open the page that shows the object.", "Select the synthetic object to change.", "Open edit mode.", "Replace only the fields covered by the goal with synthetic values.", "Save the change.", "Reload or reopen the detail view and verify the new information."];
    expectedResults = `The goal is for the intended information to change without affecting unrelated fields. The change must be saved, remain consistent after reload, and produce no validation error or unexpected data change. Original requirement: "${goal.slice(0, 240)}".`;
  } else if (createGoal) {
    preconditions = "The user has permission to create objects and the test environment is accessible.";
    steps = ["Open the create-object page.", "Complete only relevant fields with synthetic test values.", "Submit or save the object.", "Verify that the object appears in the list or detail view.", "Check that the saved information matches the stated goal."];
    expectedResults = `The goal is for a correct object to be created with the information stated in the requirement. The object must appear in the list or detail view, data must remain consistent, and no unexpected error may occur. Original requirement: "${goal.slice(0, 240)}".`;
  } else {
    preconditions = "The test environment is running, the user has the required permissions, and synthetic data is available.";
    steps = ["Open the application and navigate to the starting page for the goal.", `Perform the stated goal: ${goal.slice(0, 240)}.`, "Check that the system status and interface update.", "Verify the outcome by refreshing or reopening the detail view."];
    expectedResults = `The goal is: "${goal.slice(0, 240)}". After completion, the target event or data must be saved or visible in the intended view, related data must remain consistent, and no unexpected error may occur.`;
  }

  return { title: `E2E: ${titleSummary}`, description: `The goal was analyzed from the requirement: ${goal || "Custom user journey"}`, preconditions, steps, expectedResults };
}

export function serializeScenarioAsPlaywright(scenario: TestScenario, baseUrl: string, language: "sv" | "en" = "en"): string {
  const quote = (value: string) => JSON.stringify(value);
  const safeUrl = baseUrl.trim().replace(/\/$/, "") || "http://127.0.0.1:3000";
  const comments = scenario.steps.map((step) => `  // ${step.replace(/\r?\n/g, " ")}`).join("\n");
  const heading = language === "sv" ? "E2E-flöde" : "E2E journey";
  return `import { test, expect } from '@playwright/test';

 test.describe(${quote(scenario.title)}, () => {
  test(${quote(`${heading}: ${scenario.title}`)}, async ({ page }) => {
    await page.goto(${quote(safeUrl)});
${comments}

    // TODO: Replace this section with stable locators for the application under test.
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
