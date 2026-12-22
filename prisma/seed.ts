import fs from "node:fs";
import path from "node:path";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "../src/generated/prisma/client.ts";

interface SeedAgent {
  id: string;
  name: string;
  skills: string[];
  capacityPoints: number;
}

interface SeedRequest {
  id: string;
  title: string;
  priority: number;
  createdAt: string;
  skill: string;
  effortPoints: number;
}

interface SeedData {
  agents: SeedAgent[];
  requests: SeedRequest[];
}

async function main() {
  const seedPath = path.resolve(process.cwd(), "seed.json");
  const raw = fs.readFileSync(seedPath, "utf8");
  const data = JSON.parse(raw) as SeedData;

  const adapter = new PrismaBetterSqlite3({
    url: process.env.DATABASE_URL ?? "file:./dev.db",
  });
  const prisma = new PrismaClient({ adapter });

  try {
    for (const agent of data.agents) {
      await prisma.agent.upsert({
        where: { id: agent.id },
        update: {},
        create: {
          id: agent.id,
          name: agent.name,
          skills: JSON.stringify(agent.skills),
          capacityPoints: agent.capacityPoints,
        },
      });
    }

    for (const request of data.requests) {
      await prisma.request.upsert({
        where: { id: request.id },
        update: {},
        create: {
          id: request.id,
          title: request.title,
          priority: request.priority,
          skill: request.skill,
          effortPoints: request.effortPoints,
          createdAt: new Date(request.createdAt),
          assignedAgentId: null,
          unassignedReason: null,
        },
      });
    }

    console.log(
      `Seeded ${data.agents.length} agents and ${data.requests.length} requests.`
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error("Failed to seed database:", error);
  process.exit(1);
});
