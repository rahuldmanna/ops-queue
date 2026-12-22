import { z } from "zod";
import { prisma } from "@/lib/prisma";
import type { Priority, QueueRequest, Skill, UnassignedReason } from "@/lib/assign";
import { createRequestSchema, getNextRequestId } from "@/lib/validation";

function toQueueRequest(row: {
  id: string;
  title: string;
  priority: number;
  skill: string;
  effortPoints: number;
  createdAt: Date;
  assignedAgentId: string | null;
  unassignedReason: string | null;
}): QueueRequest {
  return {
    id: row.id,
    title: row.title,
    priority: row.priority as Priority,
    createdAt: row.createdAt.toISOString(),
    skill: row.skill as Skill,
    effortPoints: row.effortPoints,
    assignedAgentId: row.assignedAgentId,
    unassignedReason: row.unassignedReason as UnassignedReason | null,
  };
}

export async function GET() {
  const rows = await prisma.request.findMany({
    orderBy: [{ priority: "asc" }, { createdAt: "asc" }, { id: "asc" }],
  });

  return Response.json(rows.map(toQueueRequest));
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = createRequestSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        error: "Validation failed.",
        fieldErrors: z.flattenError(parsed.error).fieldErrors,
      },
      { status: 400 }
    );
  }

  const created = await prisma.$transaction(async (tx) => {
    const existing = await tx.request.findMany({ select: { id: true } });
    const id = getNextRequestId(existing.map((r) => r.id));

    return tx.request.create({
      data: {
        id,
        title: parsed.data.title,
        priority: parsed.data.priority,
        skill: parsed.data.skill,
        effortPoints: parsed.data.effortPoints,
        createdAt: new Date(),
        assignedAgentId: null,
        unassignedReason: null,
      },
    });
  });

  return Response.json(toQueueRequest(created), { status: 201 });
}
