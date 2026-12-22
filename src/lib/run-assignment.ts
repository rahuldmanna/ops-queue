import type { PrismaClient } from "@/generated/prisma/client";
import {
  assign,
  type Agent,
  type Priority,
  type QueueRequest,
  type Skill,
  type UnassignedReason,
} from "@/lib/assign";

export interface UnassignedSummaryItem {
  id: string;
  reason: UnassignedReason | null;
}

export interface RunAssignmentSummary {
  assignedCount: number;
  unassignedIds: string[];
  unassigned: UnassignedSummaryItem[];
}

export async function runAssignment(
  db: PrismaClient
): Promise<RunAssignmentSummary> {
  return db.$transaction(async (tx) => {
    const agentRows = await tx.agent.findMany({ orderBy: { id: "asc" } });
    const requestRows = await tx.request.findMany({
      orderBy: [{ priority: "asc" }, { createdAt: "asc" }, { id: "asc" }],
    });

    const agents: Agent[] = agentRows.map((row) => ({
      id: row.id,
      name: row.name,
      skills: JSON.parse(row.skills) as Skill[],
      capacityPoints: row.capacityPoints,
    }));

    const requests: QueueRequest[] = requestRows.map((row) => ({
      id: row.id,
      title: row.title,
      priority: row.priority as Priority,
      createdAt: row.createdAt.toISOString(),
      skill: row.skill as Skill,
      effortPoints: row.effortPoints,
      assignedAgentId: row.assignedAgentId,
      unassignedReason: row.unassignedReason as UnassignedReason | null,
    }));

    const previouslyAssignedIds = new Set(
      requests.filter((r) => r.assignedAgentId !== null).map((r) => r.id)
    );

    const result = assign(agents, requests);

    const toUpdate = result.requests.filter(
      (r) => !previouslyAssignedIds.has(r.id)
    );

    for (const req of toUpdate) {
      await tx.request.update({
        where: { id: req.id },
        data: {
          assignedAgentId: req.assignedAgentId,
          unassignedReason: req.unassignedReason,
        },
      });
    }

    const byId = new Map(result.requests.map((r) => [r.id, r]));
    const unassigned: UnassignedSummaryItem[] = result.unassignedIds.map(
      (id) => ({
        id,
        reason: byId.get(id)?.unassignedReason ?? null,
      })
    );

    return {
      assignedCount: result.assignedCount,
      unassignedIds: result.unassignedIds,
      unassigned,
    };
  });
}
