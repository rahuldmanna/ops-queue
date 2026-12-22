import { describe, expect, it } from "vitest";
import seed from "../../seed.json";
import {
  assign,
  type Agent,
  type Priority,
  type QueueRequest,
  type Skill,
} from "@/lib/assign";

function makeAgent(overrides: Partial<Agent> & Pick<Agent, "id">): Agent {
  return {
    name: overrides.id,
    skills: ["api"],
    capacityPoints: 5,
    ...overrides,
  };
}

function makeRequest(
  overrides: Partial<QueueRequest> & Pick<QueueRequest, "id">
): QueueRequest {
  return {
    title: `Request ${overrides.id}`,
    priority: 2,
    createdAt: "2026-11-10T09:00:00Z",
    skill: "api",
    effortPoints: 1,
    assignedAgentId: null,
    unassignedReason: null,
    ...overrides,
  };
}

function byId(requests: readonly QueueRequest[]) {
  return new Map(requests.map((r) => [r.id, r]));
}

describe("assign", () => {
  describe("ordering", () => {
    it("processes higher priority (lower number) first", () => {
      const agents = [makeAgent({ id: "A1", skills: ["api"], capacityPoints: 3 })];
      const requests = [
        makeRequest({
          id: "R1",
          priority: 2,
          createdAt: "2026-11-10T08:00:00Z",
          effortPoints: 3,
        }),
        makeRequest({
          id: "R2",
          priority: 1,
          createdAt: "2026-11-10T10:00:00Z",
          effortPoints: 3,
        }),
      ];

      const result = assign(agents, requests);
      const map = byId(result.requests);

      expect(result.assignedCount).toBe(1);
      expect(result.unassignedIds).toEqual(["R1"]);
      expect(map.get("R2")?.assignedAgentId).toBe("A1");
      expect(map.get("R2")?.unassignedReason).toBeNull();
      expect(map.get("R1")?.assignedAgentId).toBeNull();
      expect(map.get("R1")?.unassignedReason).toBe("no_capacity");
    });

    it("breaks priority ties by createdAt ascending", () => {
      const agents = [makeAgent({ id: "A1", skills: ["api"], capacityPoints: 3 })];
      const requests = [
        makeRequest({
          id: "R1",
          priority: 1,
          createdAt: "2026-11-10T10:00:00Z",
          effortPoints: 3,
        }),
        makeRequest({
          id: "R2",
          priority: 1,
          createdAt: "2026-11-10T09:00:00Z",
          effortPoints: 3,
        }),
      ];

      const result = assign(agents, requests);
      const map = byId(result.requests);

      expect(result.assignedCount).toBe(1);
      expect(result.unassignedIds).toEqual(["R1"]);
      expect(map.get("R2")?.assignedAgentId).toBe("A1");
      expect(map.get("R1")?.assignedAgentId).toBeNull();
      expect(map.get("R1")?.unassignedReason).toBe("no_capacity");
    });

    it("breaks priority and createdAt ties by request ID ascending", () => {
      const agents = [makeAgent({ id: "A1", skills: ["api"], capacityPoints: 3 })];
      const requests = [
        makeRequest({
          id: "R2",
          priority: 1,
          createdAt: "2026-11-10T09:00:00Z",
          effortPoints: 3,
        }),
        makeRequest({
          id: "R1",
          priority: 1,
          createdAt: "2026-11-10T09:00:00Z",
          effortPoints: 3,
        }),
      ];

      const result = assign(agents, requests);
      const map = byId(result.requests);

      expect(result.assignedCount).toBe(1);
      expect(result.unassignedIds).toEqual(["R2"]);
      expect(map.get("R1")?.assignedAgentId).toBe("A1");
      expect(map.get("R2")?.assignedAgentId).toBeNull();
      expect(map.get("R2")?.unassignedReason).toBe("no_capacity");
    });
  });

  describe("eligibility and reasons", () => {
    it("records no_matching_skill when no agent has the required skill", () => {
      const agents = [makeAgent({ id: "A1", skills: ["api", "ui"], capacityPoints: 5 })];
      const requests = [makeRequest({ id: "R1", skill: "security", effortPoints: 1 })];

      const result = assign(agents, requests);
      const map = byId(result.requests);

      expect(result.assignedCount).toBe(0);
      expect(result.unassignedIds).toEqual(["R1"]);
      expect(map.get("R1")?.assignedAgentId).toBeNull();
      expect(map.get("R1")?.unassignedReason).toBe("no_matching_skill");
    });

    it("records no_capacity when skilled agents lack enough remaining capacity", () => {
      const agents = [
        makeAgent({ id: "A1", skills: ["data"], capacityPoints: 2 }),
        makeAgent({ id: "A2", skills: ["api"], capacityPoints: 5 }),
      ];
      const requests = [makeRequest({ id: "R1", skill: "data", effortPoints: 3 })];

      const result = assign(agents, requests);
      const map = byId(result.requests);

      expect(result.assignedCount).toBe(0);
      expect(result.unassignedIds).toEqual(["R1"]);
      expect(map.get("R1")?.assignedAgentId).toBeNull();
      expect(map.get("R1")?.unassignedReason).toBe("no_capacity");
    });

    it("counts existing assignments toward capacity across all skills", () => {
      const agents = [
        makeAgent({ id: "A1", skills: ["api", "ui"], capacityPoints: 4 }),
      ];
      const requests = [
        makeRequest({
          id: "R1",
          skill: "api",
          effortPoints: 3,
          assignedAgentId: "A1",
          unassignedReason: null,
        }),
        makeRequest({ id: "R2", skill: "ui", effortPoints: 2 }),
        makeRequest({ id: "R3", skill: "ui", effortPoints: 1 }),
      ];

      const result = assign(agents, requests);
      const map = byId(result.requests);

      expect(result.assignedCount).toBe(1);
      expect(result.unassignedIds).toEqual(["R2"]);
      expect(map.get("R1")?.assignedAgentId).toBe("A1");
      expect(map.get("R2")?.assignedAgentId).toBeNull();
      expect(map.get("R2")?.unassignedReason).toBe("no_capacity");
      expect(map.get("R3")?.assignedAgentId).toBe("A1");
      expect(map.get("R3")?.unassignedReason).toBeNull();
    });
  });

  describe("agent selection", () => {
    it("chooses the eligible agent with the most remaining capacity after assignment", () => {
      const agents = [
        makeAgent({ id: "A1", skills: ["api"], capacityPoints: 4 }),
        makeAgent({ id: "A2", skills: ["api"], capacityPoints: 5 }),
      ];
      const requests = [makeRequest({ id: "R1", skill: "api", effortPoints: 2 })];

      const result = assign(agents, requests);
      const map = byId(result.requests);

      expect(result.assignedCount).toBe(1);
      expect(result.unassignedIds).toEqual([]);
      expect(map.get("R1")?.assignedAgentId).toBe("A2");
    });

    it("breaks ties in remaining capacity by lowest agent ID", () => {
      const agents = [
        makeAgent({ id: "A3", skills: ["data"], capacityPoints: 3 }),
        makeAgent({ id: "A2", skills: ["data"], capacityPoints: 3 }),
      ];
      const requests = [makeRequest({ id: "R1", skill: "data", effortPoints: 2 })];

      const result = assign(agents, requests);
      const map = byId(result.requests);

      expect(result.assignedCount).toBe(1);
      expect(result.unassignedIds).toEqual([]);
      expect(map.get("R1")?.assignedAgentId).toBe("A2");
    });
  });

  describe("idempotency", () => {
    it("changes nothing when rerun with no new requests and does not mutate inputs", () => {
      const agents = [
        makeAgent({ id: "A1", skills: ["api"], capacityPoints: 2 }),
        makeAgent({ id: "A2", skills: ["data"], capacityPoints: 2 }),
      ];
      const requests = [
        makeRequest({ id: "R1", skill: "api", effortPoints: 2 }),
        makeRequest({ id: "R2", skill: "api", effortPoints: 1 }),
        makeRequest({ id: "R3", skill: "security", effortPoints: 1 }),
      ];
      const originalSnapshot = structuredClone(requests);

      const first = assign(agents, requests);
      const firstSnapshot = structuredClone(first.requests);
      const second = assign(agents, first.requests);

      expect(requests).toEqual(originalSnapshot);
      expect(second.assignedCount).toBe(0);
      expect([...second.unassignedIds].sort()).toEqual(["R2", "R3"]);
      expect(second.requests).toEqual(firstSnapshot);
    });
  });

  describe("seed.json", () => {
    it("assigns the supplied seed data as expected and reruns cleanly", () => {
      const agents: Agent[] = seed.agents.map((a) => ({
        id: a.id,
        name: a.name,
        skills: a.skills as Skill[],
        capacityPoints: a.capacityPoints,
      }));
      const requests: QueueRequest[] = seed.requests.map((r) => ({
        id: r.id,
        title: r.title,
        priority: r.priority as Priority,
        createdAt: r.createdAt,
        skill: r.skill as Skill,
        effortPoints: r.effortPoints,
        assignedAgentId: null,
        unassignedReason: null,
      }));

      const first = assign(agents, requests);
      const map = byId(first.requests);

      expect(first.assignedCount).toBe(6);
      expect([...first.unassignedIds].sort()).toEqual(["R105", "R106", "R108"]);

      expect(map.get("R101")).toMatchObject({ assignedAgentId: "A2", unassignedReason: null });
      expect(map.get("R102")).toMatchObject({ assignedAgentId: "A1", unassignedReason: null });
      expect(map.get("R103")).toMatchObject({ assignedAgentId: "A3", unassignedReason: null });
      expect(map.get("R104")).toMatchObject({ assignedAgentId: "A2", unassignedReason: null });
      expect(map.get("R105")).toMatchObject({
        assignedAgentId: null,
        unassignedReason: "no_matching_skill",
      });
      expect(map.get("R106")).toMatchObject({
        assignedAgentId: null,
        unassignedReason: "no_capacity",
      });
      expect(map.get("R107")).toMatchObject({ assignedAgentId: "A1", unassignedReason: null });
      expect(map.get("R108")).toMatchObject({
        assignedAgentId: null,
        unassignedReason: "no_capacity",
      });
      expect(map.get("R109")).toMatchObject({ assignedAgentId: "A2", unassignedReason: null });

      const second = assign(agents, first.requests);
      expect(second.assignedCount).toBe(0);
      expect([...second.unassignedIds].sort()).toEqual(["R105", "R106", "R108"]);
      expect(second.requests).toEqual(first.requests);
    });
  });
});
