export type Skill = "api" | "ui" | "data" | "security";

export type Priority = 1 | 2 | 3;

export type UnassignedReason = "no_matching_skill" | "no_capacity";

export interface Agent {
  id: string;
  name: string;
  skills: Skill[];
  capacityPoints: number;
}

export interface QueueRequest {
  id: string;
  title: string;
  priority: Priority;
  createdAt: string;
  skill: Skill;
  effortPoints: number;
  assignedAgentId: string | null;
  unassignedReason: UnassignedReason | null;
}

export interface AssignmentResult {
  requests: QueueRequest[];
  assignedCount: number;
  unassignedIds: string[];
}

/**
 * Pure deterministic assignment function.
 * Must not mutate input arrays/objects or access the database.
 */
export function assign(
  agents: readonly Agent[],
  requests: readonly QueueRequest[]
): AssignmentResult {
  // 1. remaining = Map of agent id -> capacityPoints.
  //    Subtract effortPoints of every already assigned request.
  const remaining = new Map<string, number>();
  for (const agent of agents) {
    remaining.set(agent.id, agent.capacityPoints);
  }
  for (const req of requests) {
    if (req.assignedAgentId !== null && remaining.has(req.assignedAgentId)) {
      remaining.set(
        req.assignedAgentId,
        (remaining.get(req.assignedAgentId) ?? 0) - req.effortPoints
      );
    }
  }

  // 2. Shallow copy of each request so inputs are never mutated.
  const result: QueueRequest[] = requests.map((req) => ({ ...req }));

  // 3. Pending requests sorted by priority, createdAt, then id.
  const pending = result
    .filter((req) => req.assignedAgentId === null)
    .sort(
      (a, b) =>
        a.priority - b.priority ||
        Date.parse(a.createdAt) - Date.parse(b.createdAt) ||
        a.id.localeCompare(b.id, undefined, { numeric: true })
    );

  // 4. Assign each pending request to the best eligible agent.
  let assignedCount = 0;

  for (const req of pending) {
    const skilled = agents.filter((agent) => agent.skills.includes(req.skill));
    if (skilled.length === 0) {
      req.unassignedReason = "no_matching_skill";
      continue;
    }

    const eligible = skilled.filter(
      (agent) => (remaining.get(agent.id) ?? 0) >= req.effortPoints
    );
    if (eligible.length === 0) {
      req.unassignedReason = "no_capacity";
      continue;
    }

    eligible.sort(
      (a, b) =>
        (remaining.get(b.id) ?? 0) - (remaining.get(a.id) ?? 0) ||
        a.id.localeCompare(b.id, undefined, { numeric: true })
    );

    const chosen = eligible[0];
    req.assignedAgentId = chosen.id;
    req.unassignedReason = null;
    remaining.set(chosen.id, (remaining.get(chosen.id) ?? 0) - req.effortPoints);
    assignedCount += 1;
  }

  // 5. Return updated requests, count assigned in this run, and unassigned IDs.
  const unassignedIds = result
    .filter((req) => req.assignedAgentId === null)
    .map((req) => req.id);

  return {
    requests: result,
    assignedCount,
    unassignedIds,
  };
}
