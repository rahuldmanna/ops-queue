import { prisma } from "@/lib/prisma";
import type { Agent, Skill } from "@/lib/assign";

export async function GET() {
  const rows = await prisma.agent.findMany({
    orderBy: { id: "asc" },
  });

  const agents: Agent[] = rows.map((row) => ({
    id: row.id,
    name: row.name,
    skills: JSON.parse(row.skills) as Skill[],
    capacityPoints: row.capacityPoints,
  }));

  return Response.json(agents);
}
