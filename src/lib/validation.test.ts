import { describe, expect, it } from "vitest";
import { POST } from "@/app/api/requests/route";
import { createRequestSchema, getNextRequestId } from "@/lib/validation";

describe("createRequestSchema", () => {
  it("accepts a valid request and trims the title", () => {
    const result = createRequestSchema.safeParse({
      title: "  Fix checkout webhook  ",
      priority: 1,
      skill: "api",
      effortPoints: 3,
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual({
        title: "Fix checkout webhook",
        priority: 1,
        skill: "api",
        effortPoints: 3,
      });
    }
  });

  it("accepts boundary values for title length, priority, skill, and effortPoints", () => {
    const minResult = createRequestSchema.safeParse({
      title: "abc",
      priority: 3,
      skill: "security",
      effortPoints: 1,
    });
    const maxResult = createRequestSchema.safeParse({
      title: "x".repeat(120),
      priority: 2,
      skill: "data",
      effortPoints: 5,
    });

    expect(minResult.success).toBe(true);
    expect(maxResult.success).toBe(true);
  });

  it("rejects titles shorter than 3 chars after trimming", () => {
    expect(
      createRequestSchema.safeParse({
        title: "  ab  ",
        priority: 1,
        skill: "api",
        effortPoints: 2,
      }).success
    ).toBe(false);

    expect(
      createRequestSchema.safeParse({
        title: "     ",
        priority: 1,
        skill: "api",
        effortPoints: 2,
      }).success
    ).toBe(false);
  });

  it("rejects titles longer than 120 chars after trimming", () => {
    const result = createRequestSchema.safeParse({
      title: "a".repeat(121),
      priority: 1,
      skill: "ui",
      effortPoints: 2,
    });

    expect(result.success).toBe(false);
  });

  it("rejects invalid priorities", () => {
    for (const priority of [0, 4, 1.5, "1", null, undefined]) {
      const result = createRequestSchema.safeParse({
        title: "Valid title",
        priority,
        skill: "api",
        effortPoints: 2,
      });
      expect(result.success).toBe(false);
    }
  });

  it("rejects invalid skills", () => {
    for (const skill of ["devops", "API", "", null, undefined]) {
      const result = createRequestSchema.safeParse({
        title: "Valid title",
        priority: 1,
        skill,
        effortPoints: 2,
      });
      expect(result.success).toBe(false);
    }
  });

  it("rejects non-integer or out-of-range effortPoints", () => {
    for (const effortPoints of [0, 6, 2.5, "3", Number.NaN, null, undefined]) {
      const result = createRequestSchema.safeParse({
        title: "Valid title",
        priority: 1,
        skill: "api",
        effortPoints,
      });
      expect(result.success).toBe(false);
    }
  });
});

describe("getNextRequestId", () => {
  it("returns R1 when there are no existing IDs", () => {
    expect(getNextRequestId([])).toBe("R1");
  });

  it("increments from the largest numeric suffix", () => {
    expect(
      getNextRequestId(["R101", "R109", "R102", "R9", "R10"])
    ).toBe("R110");
    expect(getNextRequestId(["R999", "R101"])).toBe("R1000");
  });

  it("ignores IDs that do not match the R<digits> format", () => {
    expect(getNextRequestId(["REQ-999", "custom", "R109"])).toBe("R110");
  });
});

describe("POST /api/requests error handling", () => {
  it("returns 400 for malformed JSON", async () => {
    const req = new Request("http://localhost/api/requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{bad json",
    });

    const res = await POST(req);
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body.error).toBe("Invalid JSON body.");
  });

  it("returns 400 with fieldErrors for invalid input", async () => {
    const req = new Request("http://localhost/api/requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "  x ",
        priority: 5,
        skill: "ops",
        effortPoints: 2.5,
      }),
    });

    const res = await POST(req);
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body.error).toBe("Validation failed.");
    expect(body.fieldErrors.title).toBeDefined();
    expect(body.fieldErrors.priority).toBeDefined();
    expect(body.fieldErrors.skill).toBeDefined();
    expect(body.fieldErrors.effortPoints).toBeDefined();
  });
});
