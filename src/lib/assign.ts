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
  void agents;
  void requests;
  throw new Error("Not implemented");
}
