import { z } from "zod";

export const createRequestSchema = z.object({
  title: z
    .string({ error: "Title is required." })
    .trim()
    .min(3, "Title must be at least 3 characters.")
    .max(120, "Title must be at most 120 characters."),
  priority: z.union([z.literal(1), z.literal(2), z.literal(3)], {
    error: "Priority must be 1, 2, or 3.",
  }),
  skill: z.enum(["api", "ui", "data", "security"], {
    error: "Skill must be api, ui, data, or security.",
  }),
  effortPoints: z
    .number({ error: "Effort points must be an integer from 1 to 5." })
    .int("Effort points must be an integer from 1 to 5.")
    .min(1, "Effort points must be between 1 and 5.")
    .max(5, "Effort points must be between 1 and 5."),
});

export type CreateRequestInput = z.infer<typeof createRequestSchema>;

export function getNextRequestId(existingIds: readonly string[]): string {
  let max = 0;

  for (const id of existingIds) {
    const match = /^R(\d+)$/.exec(id);
    if (match) {
      const suffix = Number.parseInt(match[1], 10);
      if (suffix > max) {
        max = suffix;
      }
    }
  }

  return `R${max + 1}`;
}
