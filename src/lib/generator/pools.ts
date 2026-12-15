import type { CountryCode } from "./types";

export const RESERVED_DOMAINS = ["example.test", "sample.example", "test.example"] as const;

export const COUNTRY_META: Record<
  CountryCode,
  {
    nameSv: string;
    nameEn: string;
    nationalitySv: string;
    nationalityEn: string;
    currency: string;
    phonePrefix: string;
    postalFormat: (n: number) => string;
    cities: string[];
    streets: string[];
  }
> = {
  SE: {
    nameSv: "Sverige",
    nameEn: "Sweden",
    nationalitySv: "Svensk",
    nationalityEn: "Swedish",
    currency: "SEK",
    phonePrefix: "+46 70-000",
    postalFormat: (n) => `${110 + (n % 88)} ${10 + (n % 89)}`,
    cities: [
      "Stockholm",
      "Göteborg",
      "Malmö",
      "Uppsala",
      "Linköping",
      "Örebro",
      "Västerås",
      "Lund",
      "Umeå",
      "Karlstad",
    ],
    streets: [
      "Björkvägen",
      "Ekgatan",
      "Sjöstrandsgatan",
      "Norra Allén",
      "Tallstigen",
      "Kvarnbacken",
      "Solgatan",
      "Linnévägen",
    ],
  },
  NO: {
    nameSv: "Norge",
    nameEn: "Norway",
    nationalitySv: "Norsk",
    nationalityEn: "Norwegian",
    currency: "NOK",
    phonePrefix: "+47 400 00",
    postalFormat: (n) => `${1000 + (n % 8900)}`,
    cities: ["Oslo", "Bergen", "Trondheim", "Stavanger", "Tromsø", "Drammen"],
    streets: ["Fjordveien", "Parkgata", "Skogstien", "Strandpromenaden", "Nordgata"],
  },
  DK: {
    nameSv: "Danmark",
    nameEn: "Denmark",
    nationalitySv: "Dansk",
    nationalityEn: "Danish",
    currency: "DKK",
    phonePrefix: "+45 00 00",
    postalFormat: (n) => `${1000 + (n % 8900)}`,
    cities: ["Köpenhamn", "Aarhus", "Odense", "Aalborg", "Esbjerg"],
    streets: ["Bredgade", "Havnevej", "Skovvej", "Søndergade", "Lindeallé"],
  },
  FI: {
    nameSv: "Finland",
    nameEn: "Finland",
    nationalitySv: "Finsk",
    nationalityEn: "Finnish",
    currency: "EUR",
    phonePrefix: "+358 40 000",
    postalFormat: (n) => `00${100 + (n % 890)}`,
    cities: ["Helsingfors", "Esbo", "Tammerfors", "Åbo", "Uleåborg"],
    streets: ["Puistokatu", "Rantatie", "Keskuskatu", "Koivutie", "Metsäpolku"],
  },
  DE: {
    nameSv: "Tyskland",
    nameEn: "Germany",
    nationalitySv: "Tysk",
    nationalityEn: "German",
    currency: "EUR",
    phonePrefix: "+49 30 0000",
    postalFormat: (n) => `${10115 + (n % 80000)}`,
    cities: ["Berlin", "München", "Hamburg", "Köln", "Frankfurt"],
    streets: ["Lindenstraße", "Parkweg", "Bergstraße", "Hauptallee", "Seestraße"],
  },
  GB: {
    nameSv: "Storbritannien",
    nameEn: "United Kingdom",
    nationalitySv: "Brittisk",
    nationalityEn: "British",
    currency: "GBP",
    phonePrefix: "+44 7700 900",
    postalFormat: (n) => `SW1A ${(n % 9) + 1}AA`,
    cities: ["London", "Manchester", "Edinburgh", "Bristol", "Leeds"],
    streets: ["Oak Lane", "Station Road", "Meadow View", "Park Terrace", "Highfield Way"],
  },
  US: {
    nameSv: "USA",
    nameEn: "United States",
    nationalitySv: "Amerikansk",
    nationalityEn: "American",
    currency: "USD",
    phonePrefix: "+1 555-01",
    postalFormat: (n) => `${10001 + (n % 89000)}`,
    cities: ["Seattle", "Austin", "Boston", "Denver", "Chicago"],
    streets: ["Maple Ave", "Cedar St", "Harbor Blvd", "Pinecrest Dr", "Summit Way"],
  },
};

export const FEMALE_NAMES = [
  "Astrid",
  "Maja",
  "Freja",
  "Linnea",
  "Klara",
  "Elsa",
  "Elin",
  "Sofia",
  "Hanna",
  "Ebba",
  "Sigrid",
  "Alva",
  "Nora",
  "Ingrid",
  "Siri",
  "Lovisa",
  "Tove",
  "Wilma",
  "Vera",
  "Agnes",
];
export const MALE_NAMES = [
  "Erik",
  "Oskar",
  "Lucas",
  "Liam",
  "Hugo",
  "Arvid",
  "Viktor",
  "Nils",
  "Filip",
  "Axel",
  "Henrik",
  "Gustav",
  "Emil",
  "Olle",
  "Anton",
  "Albin",
  "Isak",
  "Ludvig",
  "Malte",
  "Jonas",
];
export const NONBINARY_NAMES = [
  "Alex",
  "Kim",
  "Robin",
  "Sam",
  "Mika",
  "Charlie",
  "Noa",
  "Elliot",
  "Sasha",
  "Jamie",
  "Lo",
  "Vilde",
];
export const LAST_NAMES = [
  "Lindqvist",
  "Bergström",
  "Sjöberg",
  "Holm",
  "Nyström",
  "Forsberg",
  "Engström",
  "Sandberg",
  "Ekström",
  "Wallin",
  "Lundgren",
  "Åkesson",
  "Björk",
  "Norberg",
  "Dahl",
  "Söderberg",
  "Viklund",
  "Håkansson",
  "Strand",
  "Blomqvist",
];

export const OCCUPATIONS = {
  sv: [
    "Systemutvecklare",
    "Kvalitetssäkrare (QA)",
    "Produktägare",
    "Dataanalytiker",
    "UX-designer",
    "Projektledare",
    "IT-arkitekt",
    "Ekonomichef",
    "HR-specialist",
    "Kundansvarig",
    "DevOps-ingenjör",
    "Säkerhetsanalytiker",
  ],
  en: [
    "Software Engineer",
    "QA Engineer",
    "Product Owner",
    "Data Analyst",
    "UX Designer",
    "Project Manager",
    "Solutions Architect",
    "Finance Manager",
    "HR Specialist",
    "Account Manager",
    "DevOps Engineer",
    "Security Analyst",
  ],
};

export const MARITAL_STATUS = {
  sv: ["Ogift", "Gift", "Sambo", "Skild"],
  en: ["Single", "Married", "Partnered", "Divorced"],
};

export const COMPANY_PREFIXES = [
  "Nordic",
  "Svea",
  "Fjord",
  "Klara",
  "Skandia",
  "Väst",
  "Kron",
  "Lumen",
  "Boreal",
  "Kvant",
  "Vind",
  "Ark",
];
export const COMPANY_SUFFIXES = [
  "Systems AB",
  "Tech AB",
  "Solutions AB",
  "Group AB",
  "Labs AB",
  "Digital AB",
  "Logistics AB",
  "Nordic AB",
];
export const INDUSTRIES = {
  sv: [
    "Mjukvara & SaaS",
    "FinTech",
    "E-handel",
    "Logistik",
    "Vårdadministration",
    "Försäkring",
    "Detaljhandel",
    "Tillverkning",
    "Konsulttjänster",
  ],
  en: [
    "Software & SaaS",
    "FinTech",
    "E-commerce",
    "Logistics",
    "Healthcare Admin",
    "Insurance",
    "Retail",
    "Manufacturing",
    "Consulting",
  ],
};
export const COMPANY_SIZES = ["1-10", "11-50", "51-250", "251-1000", "1000+"];

export const PRODUCTS = {
  sv: [
    { name: "Nordisk Skrivbordslampa", category: "Belysning", price: 1290 },
    { name: "Ergonomisk Arbetsstol Pro", category: "Kontor", price: 4890 },
    { name: "Mekaniskt Tangentbord 75%", category: "Elektronik", price: 1590 },
    { name: "Termosmugg Stål 500ml", category: "Hem & Kök", price: 349 },
    { name: "Brusreducerande Hörlurar", category: "Elektronik", price: 2990 },
    { name: "Ultralätt Ryggsäck 22L", category: "Resa", price: 1190 },
    { name: "USB-C Dockningsstation", category: "Elektronik", price: 1890 },
    { name: "Ullpläd Fjordgrå", category: "Hem & Kök", price: 890 },
  ],
  en: [
    { name: "Nordic Desk Lamp", category: "Lighting", price: 129 },
    { name: "Ergonomic Office Chair Pro", category: "Office", price: 489 },
    { name: "Mechanical Keyboard 75%", category: "Electronics", price: 159 },
    { name: "Insulated Steel Mug 500ml", category: "Home & Kitchen", price: 35 },
    { name: "Noise-Cancelling Headphones", category: "Electronics", price: 299 },
    { name: "Ultralight Backpack 22L", category: "Travel", price: 119 },
    { name: "USB-C Docking Station", category: "Electronics", price: 189 },
    { name: "Fjord Wool Throw", category: "Home & Kitchen", price: 89 },
  ],
};

export const DEPARTMENTS = {
  sv: [
    "Teknik & Produkt",
    "Kvalitet & Test",
    "Sälj & Marknad",
    "Ekonomi",
    "HR & Kultur",
    "Kundsupport",
    "Drift & Säkerhet",
  ],
  en: [
    "Engineering & Product",
    "Quality & QA",
    "Sales & Marketing",
    "Finance",
    "People & HR",
    "Customer Support",
    "Operations & Security",
  ],
};

export const PAYMENT_STATUSES = ["paid", "pending", "overdue", "refunded", "cancelled"] as const;
export const DELIVERY_STATUSES = [
  "processing",
  "shipped",
  "in_transit",
  "delivered",
  "returned",
] as const;
export const PAYMENT_METHODS = [
  "Swish (Test)",
  "Klarna (Test)",
  "Invoice (Test)",
  "Card Token (Test)",
  "SEPA (Test)",
] as const;
export const CREDIT_RISK = ["Low", "Moderate", "Elevated", "Synthetic-Review"] as const;
export const EMPLOYMENT_STATUS = {
  sv: ["Tillsvidare", "Provanställd", "Konsult", "Föräldraledig"],
  en: ["Permanent", "Probation", "Contractor", "On Leave"],
};

export const FRUIT_NAMES = {
  sv: [
    "Äpple",
    "Päron",
    "Plommon",
    "Körsbär",
    "Mango",
    "Kiwi",
    "Citron",
    "Blåbär",
    "Hallon",
    "Persika",
  ],
  en: [
    "Apple",
    "Pear",
    "Plum",
    "Cherry",
    "Mango",
    "Kiwi",
    "Lemon",
    "Blueberry",
    "Raspberry",
    "Peach",
  ],
};

export const FLOWER_NAMES = {
  sv: [
    "Tulpan",
    "Ros",
    "Lilja",
    "Orkidé",
    "Blåklocka",
    "Lavendel",
    "Pion",
    "Dahlia",
    "Krokus",
    "Solros",
  ],
  en: [
    "Tulip",
    "Rose",
    "Lily",
    "Orchid",
    "Bluebell",
    "Lavender",
    "Peony",
    "Dahlia",
    "Crocus",
    "Sunflower",
  ],
};
