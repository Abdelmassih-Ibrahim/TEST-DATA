import { describe, expect, it } from "vitest";
import { canManageOrganization, canManageProjects } from "@/lib/enterprise";
import { DOMAIN_PROFILES } from "@/lib/domain-profiles";
import { COMMERCIAL_PLANS } from "@/lib/commercial-plans";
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
});
