import { beforeEach, describe, expect, it } from "vitest";
import { canManageOrganization, canManageProjects } from "@/lib/enterprise";
import { evaluateDataPolicy } from "@/lib/data-governance";
import { DOMAIN_PROFILES } from "@/lib/domain-profiles";
import { COMMERCIAL_PLANS } from "@/lib/commercial-plans";

describe("enterprise foundation", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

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

  it("blocks non-synthetic PII and blocked fields", () => {
    window.localStorage.setItem("dataforge:data-policies", JSON.stringify([{
      id: "policy",
      name: "Enterprise",
      enabled: true,
      requireSyntheticData: true,
      blockRealPii: true,
      blockedFields: ["national_id"],
      allowedCountries: [],
      updatedAt: new Date().toISOString(),
    }]));

    const result = evaluateDataPolicy({
      country: "SE",
      fieldNames: ["national_id"],
      containsRealPii: true,
      syntheticOnly: false,
    });

    expect(result.passed).toBe(false);
    expect(result.blockedReasons.length).toBeGreaterThanOrEqual(3);
  });

  it("includes all documented industry profiles", () => {
    expect(DOMAIN_PROFILES.map((profile) => profile.id)).toEqual(
      expect.arrayContaining(["banking", "commerce", "healthcare", "insurance", "public", "hr", "logistics", "education"]),
    );
  });

  it("defines all commercial plan tiers", () => {
    expect(COMMERCIAL_PLANS.map((plan) => plan.id)).toEqual(["individual", "team", "enterprise"]);
  });
});
