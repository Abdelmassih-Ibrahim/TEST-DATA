export const SCENARIO_POOLS = {
  saas: {
    plans: ["Starter", "Team", "Business", "Enterprise"],
    subscriptionStatuses: ["trialing", "active", "past_due", "paused", "canceled"],
    billingCycles: ["monthly", "annual"],
    paymentStatuses: ["paid", "pending", "failed", "retrying"],
  },
  logistics: {
    carriers: ["Northstar Test Freight", "Bluebird Parcel Test", "DemoLine Logistics"],
    statuses: ["label_created", "picked_up", "in_transit", "delivered", "exception", "returned"],
  },
  support: {
    categories: ["access", "billing", "bug_report", "how_to", "integration", "service_outage"],
    priorities: ["low", "normal", "high", "urgent"],
    statuses: ["new", "open", "waiting", "resolved", "closed"],
    teams: ["Support Alpha", "Support Beta", "QA Escalations"],
    subjects: [
      "Cannot sign in",
      "Invoice question",
      "Integration timeout",
      "Unexpected validation error",
      "Feature guidance",
    ],
  },
  apiEvents: {
    services: ["identity-api", "catalog-api", "orders-api", "billing-api"],
    endpoints: ["/v1/accounts", "/v1/items", "/v1/orders", "/v1/invoices", "/v1/events"],
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    statuses: [200, 200, 201, 202, 204, 400, 401, 404, 409, 422, 429, 500, 503],
  },
  security: {
    actions: [
      "session.login",
      "session.logout",
      "mfa.challenge",
      "role.updated",
      "token.revoked",
      "policy.denied",
    ],
    results: ["success", "failure", "blocked"],
    resourceTypes: ["account", "role", "api_key", "session", "policy"],
  },
  iot: {
    sensors: [
      { type: "temperature", unit: "C", min: -10, max: 45 },
      { type: "humidity", unit: "%", min: 10, max: 95 },
      { type: "pressure", unit: "kPa", min: 80, max: 120 },
      { type: "vibration", unit: "mm/s", min: 0, max: 30 },
    ],
    qualities: ["valid", "valid", "estimated", "out_of_range"],
  },
  healthcare: {
    departments: [
      "Scheduling",
      "Radiology Admin",
      "Laboratory Admin",
      "Outpatient Admin",
      "Records Admin",
    ],
    statuses: ["scheduled", "confirmed", "checked_in", "completed", "cancelled", "no_show"],
  },
  insurance: {
    types: ["property", "vehicle", "travel", "equipment", "business_interruption"],
    statuses: [
      "submitted",
      "under_review",
      "awaiting_documents",
      "approved",
      "partially_approved",
      "rejected",
      "paid",
    ],
    risks: ["low", "standard", "elevated", "manual_review"],
  },
} as const;
