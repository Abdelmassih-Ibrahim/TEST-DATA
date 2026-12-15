export type PlanId = "individual" | "team" | "enterprise";

export interface CommercialPlan {
  id: PlanId;
  name: string;
  workspaces: number;
  users: number;
  datasetsPerMonth: number;
  apiRequestsPerMonth: number;
  integrations: number;
  retentionDays: number;
  priceMonthly: number | null;
}

export const COMMERCIAL_PLANS: CommercialPlan[] = [
  {
    id: "individual",
    name: "Individual",
    workspaces: 1,
    users: 1,
    datasetsPerMonth: 100,
    apiRequestsPerMonth: 1000,
    integrations: 0,
    retentionDays: 30,
    priceMonthly: 0,
  },
  {
    id: "team",
    name: "Team",
    workspaces: 10,
    users: 50,
    datasetsPerMonth: 5000,
    apiRequestsPerMonth: 100000,
    integrations: 6,
    retentionDays: 365,
    priceMonthly: 49,
  },
  {
    id: "enterprise",
    name: "Enterprise",
    workspaces: -1,
    users: -1,
    datasetsPerMonth: -1,
    apiRequestsPerMonth: -1,
    integrations: -1,
    retentionDays: -1,
    priceMonthly: null,
  },
];

export function exceedsPlanLimit(
  plan: CommercialPlan,
  metric: "datasetsPerMonth" | "apiRequestsPerMonth" | "workspaces" | "users",
  used: number,
): boolean {
  const limit = plan[metric];
  return limit !== -1 && used >= limit;
}
