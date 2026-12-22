"use client";

import { useState } from "react";
import type { QueueRequest } from "@/lib/assign";

interface FieldErrors {
  title?: string[];
  priority?: string[];
  skill?: string[];
  effortPoints?: string[];
}

interface CreateRequestFormProps {
  onCreated: (request: QueueRequest) => Promise<void> | void;
}

export default function CreateRequestForm({
  onCreated,
}: CreateRequestFormProps) {
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState("2");
  const [skill, setSkill] = useState("api");
  const [effortPoints, setEffortPoints] = useState("1");
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setFieldErrors({});
    setError(null);
    setSuccessMessage(null);

    const payload = {
      title,
      priority: Number(priority),
      skill,
      effortPoints: effortPoints === "" ? undefined : Number(effortPoints),
    };

    try {
      const response = await fetch("/api/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await response.json().catch(() => null)) as
        | QueueRequest
        | { error?: string; fieldErrors?: FieldErrors }
        | null;

      if (!response.ok) {
        const errData = data as {
          error?: string;
          fieldErrors?: FieldErrors;
        } | null;

        if (errData?.fieldErrors) {
          setFieldErrors(errData.fieldErrors);
        }

        setError(errData?.error ?? "Failed to create request.");
        return;
      }

      const created = data as QueueRequest;
      setTitle("");
      setPriority("2");
      setSkill("api");
      setEffortPoints("1");
      setSuccessMessage(`Added ${created.id}: "${created.title}".`);
      await onCreated(created);
    } catch {
      setError("Network error while creating request. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section
      aria-label="Add request"
      className="rounded-lg border border-slate-200 bg-white p-4"
    >
      <h2 className="text-sm font-semibold text-slate-900">Add request</h2>

      <form onSubmit={handleSubmit} noValidate className="mt-3 space-y-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
          <div className="flex flex-col gap-1 sm:col-span-2 lg:col-span-5">
            <label
              htmlFor="request-title"
              className="text-xs font-medium text-slate-700"
            >
              Title
            </label>
            <input
              id="request-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Fix login timeout"
              disabled={submitting}
              aria-invalid={Boolean(fieldErrors.title?.length)}
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500 disabled:bg-slate-50 disabled:text-slate-500"
            />
            {fieldErrors.title?.[0] && (
              <p className="text-xs text-red-700">{fieldErrors.title[0]}</p>
            )}
          </div>

          <div className="flex flex-col gap-1 lg:col-span-2">
            <label
              htmlFor="request-priority"
              className="text-xs font-medium text-slate-700"
            >
              Priority
            </label>
            <select
              id="request-priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              disabled={submitting}
              aria-invalid={Boolean(fieldErrors.priority?.length)}
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500 disabled:bg-slate-50 disabled:text-slate-500"
            >
              <option value="1">P1 · High</option>
              <option value="2">P2 · Medium</option>
              <option value="3">P3 · Low</option>
            </select>
            {fieldErrors.priority?.[0] && (
              <p className="text-xs text-red-700">{fieldErrors.priority[0]}</p>
            )}
          </div>

          <div className="flex flex-col gap-1 lg:col-span-2">
            <label
              htmlFor="request-skill"
              className="text-xs font-medium text-slate-700"
            >
              Skill
            </label>
            <select
              id="request-skill"
              value={skill}
              onChange={(e) => setSkill(e.target.value)}
              disabled={submitting}
              aria-invalid={Boolean(fieldErrors.skill?.length)}
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500 disabled:bg-slate-50 disabled:text-slate-500"
            >
              <option value="api">API</option>
              <option value="ui">UI</option>
              <option value="data">Data</option>
              <option value="security">Security</option>
            </select>
            {fieldErrors.skill?.[0] && (
              <p className="text-xs text-red-700">{fieldErrors.skill[0]}</p>
            )}
          </div>

          <div className="flex flex-col gap-1 lg:col-span-1">
            <label
              htmlFor="request-effort"
              className="text-xs font-medium text-slate-700"
            >
              Effort
            </label>
            <input
              id="request-effort"
              type="number"
              min={1}
              max={5}
              step={1}
              value={effortPoints}
              onChange={(e) => setEffortPoints(e.target.value)}
              disabled={submitting}
              aria-invalid={Boolean(fieldErrors.effortPoints?.length)}
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500 disabled:bg-slate-50 disabled:text-slate-500"
            />
            {fieldErrors.effortPoints?.[0] && (
              <p className="text-xs text-red-700">
                {fieldErrors.effortPoints[0]}
              </p>
            )}
          </div>

          <div className="flex flex-col justify-end lg:col-span-2">
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-md bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? "Adding…" : "Add request"}
            </button>
          </div>
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
          >
            {error}
          </p>
        )}

        {successMessage && (
          <p
            role="status"
            className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800"
          >
            {successMessage}
          </p>
        )}
      </form>
    </section>
  );
}
