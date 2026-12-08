import { describe, expect, it } from "vitest";
import { createDefaultConfig } from "@/lib/generator/defaults";
import { generateDataset } from "@/lib/generator/engine";

describe("synthetic data generator", () => {
  it("uses only reserved test domains for generated personal emails", () => {
    const config = { ...createDefaultConfig("personal"), count: 100 };
    const dataset = generateDataset(config);
    const emails = dataset.tables.flatMap((table) =>
      table.rows
        .map((row) => row.email)
        .filter((email): email is string => typeof email === "string"),
    );

    expect(emails).toHaveLength(100);
    expect(emails.every((email) => /\.(test|example)$/.test(email))).toBe(true);
    expect(dataset.validation.reservedDomainsOnly).toBe(true);
  });
});
