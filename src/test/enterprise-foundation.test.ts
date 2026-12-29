import { describe, expect, it } from "vitest";
import { canManageOrganization, canManageProjects } from "@/lib/enterprise";
import { DOMAIN_PROFILES } from "@/lib/domain-profiles";
import { COMMERCIAL_PLANS, exceedsPlanLimit } from "@/lib/commercial-plans";
import { getUsageCounter, incrementUsage } from "@/lib/enterprise-platform";

describe("enterprise foundation", () => {
  it("limits organization administration to owners and administrators", () => {
    expect(canManageOrganization("owner")).toBe(true);
    expect(canManageOrganization("administrator")).toBe(true);
    expect(canManageOrganization("test_lead")).toBe(false);
    expect(canManageOrganization("viewer")).toBe(false);
  });

  it("allows test leads to manage projects", () => {
    expect(canManageProjects("test_lead")).toBe(true);
    expect(canManageProjects("developer")).toBe(false);
  });

  it("includes all documented industry profiles", () => {
    expect(DOMAIN_PROFILES.map((profile) => profile.id)).toEqual(
      expect.arrayContaining([
        "banking",
        "commerce",
        "healthcare",
        "insurance",
        "public",
        "hr",
        "logistics",
        "education",
      ]),
    );
  });

  it("defines all commercial plan tiers", () => {
    expect(COMMERCIAL_PLANS.map((plan) => plan.id)).toEqual(["individual", "team", "enterprise"]);
  });

  it("tracks enterprise usage per month", () => {
    const projectId = "test-project";
    const initial = getUsageCounter(projectId);
    const incremented = incrementUsage(projectId, "datasets", 3);
    expect(incremented.datasets).toBe(initial.datasets + 3);
  });

  it("enforces finite plan limits and allows enterprise limits", () => {
    expect(exceedsPlanLimit(COMMERCIAL_PLANS[0]!, "datasetsPerMonth", 100)).toBe(true);
    expect(exceedsPlanLimit(COMMERCIAL_PLANS[2]!, "datasetsPerMonth", 1000000)).toBe(false);
  });
});
