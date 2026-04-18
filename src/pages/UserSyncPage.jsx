import { useMemo, useState } from "react";
import { Button } from "../components/Button";
import { EmptyState } from "../components/EmptyState";
import { PageHeader } from "../components/PageHeader";
import { StatusBadge } from "../components/StatusBadge";
import { useAppData } from "../context/AppStore";
import { formatDateTime } from "../utils/date";

const scenarioOptions = [
  { value: "live", label: "Live source" },
  { value: "empty", label: "Empty source" },
  { value: "failure", label: "Failure" },
];

export function UserSyncPage() {
  const { forceUserSync, getSyncRuns, lastUserSync } = useAppData();
  const [scenario, setScenario] = useState("live");
  const [busy, setBusy] = useState(false);

  const syncRuns = useMemo(() => getSyncRuns(), [getSyncRuns]);

  async function handleForceSync() {
    setBusy(true);
    await new Promise((resolve) => setTimeout(resolve, 400));
    forceUserSync({ scenario });
    setBusy(false);
  }

  const latestRun = syncRuns[0] ?? null;

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="User Sync"
        title="User sync"
        actions={
          <>
            <select
              value={scenario}
              onChange={(event) => setScenario(event.target.value)}
              className="min-h-[42px] rounded-2xl border border-slate-200 bg-white px-4 py-2 text-sm text-slate-700 outline-none focus:border-brand-400"
            >
              {scenarioOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <Button onClick={handleForceSync} disabled={busy}>
              {busy ? "Syncing..." : "Force sync"}
            </Button>
          </>
        }
      />

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
        <div className="surface-card p-4">
          <p className="text-sm text-slate-500">Last sync</p>
          <p className="mt-2 text-lg font-semibold text-slate-900">
            {lastUserSync?.lastSyncAt ? formatDateTime(lastUserSync.lastSyncAt) : "-"}
          </p>
        </div>
        <div className="surface-card p-4">
          <p className="text-sm text-slate-500">Status</p>
          <div className="mt-2">
            <StatusBadge status={lastUserSync?.status === "failed" ? "denied" : lastUserSync?.status === "empty" ? "pending" : "available"}>
              {lastUserSync?.status ?? "Idle"}
            </StatusBadge>
          </div>
        </div>
        <div className="surface-card p-4">
          <p className="text-sm text-slate-500">Added</p>
          <p className="mt-2 text-lg font-semibold text-slate-900">{lastUserSync?.addedCount ?? 0}</p>
        </div>
        <div className="surface-card p-4">
          <p className="text-sm text-slate-500">Updated</p>
          <p className="mt-2 text-lg font-semibold text-slate-900">{lastUserSync?.updatedCount ?? 0}</p>
        </div>
        <div className="surface-card p-4">
          <p className="text-sm text-slate-500">Deactivated</p>
          <p className="mt-2 text-lg font-semibold text-slate-900">{lastUserSync?.deactivatedCount ?? 0}</p>
        </div>
      </div>

      {latestRun ? (
        <div className="surface-card p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-slate-900">Latest run</h2>
            <StatusBadge status={latestRun.status === "failed" ? "denied" : latestRun.status === "empty" ? "pending" : "available"}>
              {latestRun.summary}
            </StatusBadge>
          </div>
        </div>
      ) : null}

      <div className="surface-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-slate-900">Recent runs</h2>
          <StatusBadge status="manual">{syncRuns.length}</StatusBadge>
        </div>

        {syncRuns.length ? (
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-[880px] text-left text-sm">
              <thead className="text-slate-500">
                <tr>
                  <th className="pb-4 pr-6 font-medium">Time</th>
                  <th className="pb-4 pr-6 font-medium">Scenario</th>
                  <th className="pb-4 pr-6 font-medium">Status</th>
                  <th className="pb-4 pr-6 font-medium">Added</th>
                  <th className="pb-4 pr-6 font-medium">Updated</th>
                  <th className="pb-4 pr-6 font-medium">Deactivated</th>
                  <th className="pb-4 font-medium">Summary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {syncRuns.map((run) => (
                  <tr key={run.id}>
                    <td className="py-3 pr-6 whitespace-nowrap">{formatDateTime(run.completedAt ?? run.startedAt)}</td>
                    <td className="py-3 pr-6 capitalize">{run.scenario}</td>
                    <td className="py-3 pr-6">
                      <StatusBadge status={run.status === "failed" ? "denied" : run.status === "empty" ? "pending" : "available"}>
                        {run.status}
                      </StatusBadge>
                    </td>
                    <td className="py-3 pr-6">{run.addedCount}</td>
                    <td className="py-3 pr-6">{run.updatedCount}</td>
                    <td className="py-3 pr-6">{run.deactivatedCount}</td>
                    <td className="py-3">{run.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="No sync runs" />
        )}
      </div>
    </div>
  );
}

