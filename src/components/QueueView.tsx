"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import CreateRequestForm from "@/components/CreateRequestForm";
import type {
  Agent,
  Priority,
  QueueRequest,
  Skill,
  UnassignedReason,
} from "@/lib/assign";
import type { RunAssignmentSummary } from "@/lib/run-assignment";

type PriorityFilter = "all" | "1" | "2" | "3";
type AssignmentFilter = "all" | "assigned" | "unassigned";

const PRIORITY_LABELS: Record<Priority, { text: string; className: string }> = {
  1: {
    text: "P1 · High",
    className: "bg-red-50 text-red-700 ring-red-200",
  },
  2: {
    text: "P2 · Medium",
    className: "bg-amber-50 text-amber-800 ring-amber-200",
  },
  3: {
    text: "P3 · Low",
    className: "bg-slate-100 text-slate-700 ring-slate-200",
  },
};

const SKILL_LABELS: Record<Skill, string> = {
  api: "API",
  ui: "UI",
  data: "Data",
  security: "Security",
};

function formatEffort(points: number): string {
  return points === 1 ? "1 pt" : `${points} pts`;
}

function formatUnassignedReason(reason: UnassignedReason | null): string {
  if (reason === "no_matching_skill") {
    return "No matching skill";
  }

  if (reason === "no_capacity") {
    return "No capacity";
  }

  return "Pending";
}

function getAssignmentDisplay(
  request: QueueRequest,
  agentNames: Map<string, string>
): { label: string; className: string } {
  if (request.assignedAgentId !== null) {
    return {
      label: agentNames.get(request.assignedAgentId) ?? request.assignedAgentId,
      className: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    };
  }

  if (request.unassignedReason !== null) {
    return {
      label: formatUnassignedReason(request.unassignedReason),
      className: "bg-orange-50 text-orange-800 ring-orange-200",
    };
  }

  return {
    label: "Pending",
    className: "bg-slate-100 text-slate-600 ring-slate-200",
  };
}

export default function QueueView() {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [requests, setRequests] = useState<QueueRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [runError, setRunError] = useState<string | null>(null);
  const [runSummary, setRunSummary] = useState<RunAssignmentSummary | null>(
    null
  );
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>("all");
  const [assignmentFilter, setAssignmentFilter] =
    useState<AssignmentFilter>("all");

  const loadQueue = useCallback(async (showLoading = true) => {
    if (showLoading) {
      setLoading(true);
    }
    setError(null);

    try {
      const [agentsRes, requestsRes] = await Promise.all([
        fetch("/api/agents", { cache: "no-store" }),
        fetch("/api/requests", { cache: "no-store" }),
      ]);

      if (!agentsRes.ok || !requestsRes.ok) {
        throw new Error("Failed to load queue data from the server.");
      }

      const [agentsData, requestsData] = (await Promise.all([
        agentsRes.json(),
        requestsRes.json(),
      ])) as [Agent[], QueueRequest[]];

      setAgents(agentsData);
      setRequests(requestsData);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load queue data."
      );
    } finally {
      if (showLoading) {
        setLoading(false);
      }
    }
  }, []);

  const handleRunAssignment = useCallback(async () => {
    setRunning(true);
    setRunError(null);
    setRunSummary(null);

    try {
      const response = await fetch("/api/assignments/run", { method: "POST" });
      const data = (await response.json().catch(() => null)) as
        | RunAssignmentSummary
        | { error?: string }
        | null;

      if (!response.ok) {
        const message =
          data && "error" in data && data.error
            ? data.error
            : "Failed to run assignment.";
        setRunError(message);
        return;
      }

      setRunSummary(data as RunAssignmentSummary);
      await loadQueue(false);
    } catch {
      setRunError("Network error while running assignment. Please try again.");
    } finally {
      setRunning(false);
    }
  }, [loadQueue]);

  useEffect(() => {
    void loadQueue();
  }, [loadQueue]);

  const agentNames = useMemo(
    () => new Map(agents.map((agent) => [agent.id, agent.name])),
    [agents]
  );

  const filteredRequests = useMemo(() => {
    return requests.filter((req) => {
      if (priorityFilter !== "all" && req.priority !== Number(priorityFilter)) {
        return false;
      }

      if (assignmentFilter === "assigned" && req.assignedAgentId === null) {
        return false;
      }

      if (assignmentFilter === "unassigned" && req.assignedAgentId !== null) {
        return false;
      }

      return true;
    });
  }, [requests, priorityFilter, assignmentFilter]);

  const hasActiveFilters =
    priorityFilter !== "all" || assignmentFilter !== "all";

  const requestTitles = useMemo(
    () => new Map(requests.map((req) => [req.id, req.title])),
    [requests]
  );

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Ops Queue
          </h1>
          <p className="text-sm text-slate-600">
            Operational requests and their assignment status.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleRunAssignment()}
          disabled={running || loading}
          className="w-full rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
        >
          {running ? "Running…" : "Run assignment"}
        </button>
      </header>

      {runError && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          <p className="font-medium">Assignment failed</p>
          <p className="mt-0.5">{runError}</p>
        </div>
      )}

      {runSummary && (
        <div
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
        >
          <p className="font-medium">
            Assigned {runSummary.assignedCount}{" "}
            {runSummary.assignedCount === 1 ? "request" : "requests"} in this
            run.
          </p>
          {runSummary.unassigned.length === 0 ? (
            <p className="mt-1 text-emerald-800">All requests are assigned.</p>
          ) : (
            <div className="mt-2 space-y-1">
              <p className="text-emerald-800">
                {runSummary.unassigned.length}{" "}
                {runSummary.unassigned.length === 1
                  ? "request remains"
                  : "requests remain"}{" "}
                unassigned:
              </p>
              <ul className="list-disc space-y-0.5 pl-5 text-emerald-900">
                {runSummary.unassigned.map((item) => (
                  <li key={item.id}>
                    <span className="font-medium">{item.id}</span>
                    {requestTitles.get(item.id)
                      ? ` (${requestTitles.get(item.id)})`
                      : ""}
                    : {formatUnassignedReason(item.reason)}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      <CreateRequestForm onCreated={() => loadQueue(false)} />

      <section
        aria-label="Filters"
        className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:flex-row sm:items-end sm:justify-between"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex flex-col gap-1">
            <label
              htmlFor="priority-filter"
              className="text-xs font-medium text-slate-700"
            >
              Priority
            </label>
            <select
              id="priority-filter"
              value={priorityFilter}
              onChange={(e) =>
                setPriorityFilter(e.target.value as PriorityFilter)
              }
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500"
            >
              <option value="all">All priorities</option>
              <option value="1">P1 · High</option>
              <option value="2">P2 · Medium</option>
              <option value="3">P3 · Low</option>
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label
              htmlFor="assignment-filter"
              className="text-xs font-medium text-slate-700"
            >
              Assignment
            </label>
            <select
              id="assignment-filter"
              value={assignmentFilter}
              onChange={(e) =>
                setAssignmentFilter(e.target.value as AssignmentFilter)
              }
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500"
            >
              <option value="all">All</option>
              <option value="assigned">Assigned</option>
              <option value="unassigned">Unassigned</option>
            </select>
          </div>
        </div>

        {!loading && !error && (
          <div className="flex items-center gap-3 text-sm text-slate-600">
            <span>
              Showing {filteredRequests.length} of {requests.length} requests
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setPriorityFilter("all");
                  setAssignmentFilter("all");
                }}
                className="font-medium text-slate-900 underline underline-offset-2 hover:text-slate-600"
              >
                Clear
              </button>
            )}
          </div>
        )}
      </section>

      {loading && (
        <div
          role="status"
          className="rounded-lg border border-slate-200 bg-white px-4 py-12 text-center text-sm text-slate-600"
        >
          Loading queue…
        </div>
      )}

      {!loading && error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-6 text-sm text-red-800"
        >
          <p className="font-medium">Unable to load queue</p>
          <p className="mt-1">{error}</p>
          <button
            type="button"
            onClick={() => void loadQueue()}
            className="mt-3 rounded-md bg-red-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-800"
          >
            Retry
          </button>
        </div>
      )}

      {!loading && !error && filteredRequests.length === 0 && (
        <div className="rounded-lg border border-slate-200 bg-white px-4 py-12 text-center text-sm text-slate-600">
          {requests.length === 0 ? (
            <p>No requests in the queue yet.</p>
          ) : (
            <div className="space-y-2">
              <p>No requests match the selected filters.</p>
              <button
                type="button"
                onClick={() => {
                  setPriorityFilter("all");
                  setAssignmentFilter("all");
                }}
                className="font-medium text-slate-900 underline underline-offset-2 hover:text-slate-600"
              >
                Clear filters
              </button>
            </div>
          )}
        </div>
      )}

      {!loading && !error && filteredRequests.length > 0 && (
        <>
          {/* Table view for medium and larger screens */}
          <div className="hidden overflow-hidden rounded-lg border border-slate-200 bg-white md:block">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-medium uppercase tracking-wide text-slate-500">
                <tr>
                  <th scope="col" className="px-4 py-3">
                    Request
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Priority
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Skill
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Effort
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Assignment
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredRequests.map((req) => {
                  const priority = PRIORITY_LABELS[req.priority];
                  const assignment = getAssignmentDisplay(req, agentNames);

                  return (
                    <tr key={req.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">
                          {req.title}
                        </div>
                        <div className="text-xs text-slate-500">{req.id}</div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${priority.className}`}
                        >
                          {priority.text}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                        {SKILL_LABELS[req.skill]}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                        {formatEffort(req.effortPoints)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${assignment.className}`}
                        >
                          {assignment.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Card view for narrow screens */}
          <ul className="space-y-3 md:hidden">
            {filteredRequests.map((req) => {
              const priority = PRIORITY_LABELS[req.priority];
              const assignment = getAssignmentDisplay(req, agentNames);

              return (
                <li
                  key={req.id}
                  className="rounded-lg border border-slate-200 bg-white p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="font-medium text-slate-900">
                        {req.title}
                      </h2>
                      <p className="text-xs text-slate-500">{req.id}</p>
                    </div>
                    <span
                      className={`shrink-0 inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${priority.className}`}
                    >
                      {priority.text}
                    </span>
                  </div>

                  <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-slate-100 pt-3 text-sm">
                    <div>
                      <dt className="text-xs text-slate-500">Skill</dt>
                      <dd className="font-medium text-slate-800">
                        {SKILL_LABELS[req.skill]}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Effort</dt>
                      <dd className="font-medium text-slate-800">
                        {formatEffort(req.effortPoints)}
                      </dd>
                    </div>
                    <div className="col-span-2">
                      <dt className="text-xs text-slate-500">Assignment</dt>
                      <dd className="mt-1">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${assignment.className}`}
                        >
                          {assignment.label}
                        </span>
                      </dd>
                    </div>
                  </dl>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
