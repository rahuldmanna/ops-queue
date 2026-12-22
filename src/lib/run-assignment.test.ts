import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import seed from "../../seed.json";
import { PrismaClient } from "@/generated/prisma/client";
import { runAssignment } from "@/lib/run-assignment";

const MIGRATION_PATH = path.resolve(
  process.cwd(),
  "prisma/migrations/20261222063810_init/migration.sql"
);

describe("runAssignment (separate test database)", () => {
  let tempDir = "";
  let testPrisma: PrismaClient;

  beforeEach(async () => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "ops-queue-test-"));
    const dbPath = path.join(tempDir, "test.db");

    const adapter = new PrismaBetterSqlite3({ url: `file:${dbPath}` });
    testPrisma = new PrismaClient({ adapter });

    const migrationSql = fs.readFileSync(MIGRATION_PATH, "utf8");
    const statements = migrationSql
      .split(";")
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    for (const statement of statements) {
      await testPrisma.$executeRawUnsafe(statement);
    }

    for (const agent of seed.agents) {
      await testPrisma.agent.create({
        data: {
          id: agent.id,
          name: agent.name,
          skills: JSON.stringify(agent.skills),
          capacityPoints: agent.capacityPoints,
        },
      });
    }

    for (const req of seed.requests) {
      await testPrisma.request.create({
        data: {
          id: req.id,
          title: req.title,
          priority: req.priority,
          skill: req.skill,
          effortPoints: req.effortPoints,
          createdAt: new Date(req.createdAt),
          assignedAgentId: null,
          unassignedReason: null,
        },
      });
    }
  });

  afterEach(async () => {
    await testPrisma.$disconnect();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it("persists assignments and leaves database state identical on rerun", async () => {
    const first = await runAssignment(testPrisma);
    const stateAfterFirst = await testPrisma.request.findMany({
      orderBy: { id: "asc" },
    });

    expect(first.assignedCount).toBe(6);
    expect([...first.unassignedIds].sort()).toEqual(["R105", "R106", "R108"]);
    expect(new Map(first.unassigned.map((u) => [u.id, u.reason]))).toEqual(
      new Map([
        ["R105", "no_matching_skill"],
        ["R106", "no_capacity"],
        ["R108", "no_capacity"],
      ])
    );

    const second = await runAssignment(testPrisma);
    const stateAfterSecond = await testPrisma.request.findMany({
      orderBy: { id: "asc" },
    });

    expect(second.assignedCount).toBe(0);
    expect([...second.unassignedIds].sort()).toEqual(["R105", "R106", "R108"]);
    expect(second.unassigned).toEqual(first.unassigned);
    expect(stateAfterSecond).toEqual(stateAfterFirst);
  });
});
