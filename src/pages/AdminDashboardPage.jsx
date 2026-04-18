import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Link } from "react-router-dom";
import { Button } from "../components/Button";
import { PageHeader } from "../components/PageHeader";
import { StatusBadge } from "../components/StatusBadge";
import { useAppData } from "../context/AppStore";
import { formatDateTime } from "../utils/date";

const operationLinks = [
  { to: "/technical-issues", title: "Technical issues" },
  { to: "/sensor-issues", title: "Sensor issues" },
  { to: "/gate-exceptions", title: "Gate exceptions" },
  { to: "/user-sync", title: "User sync" },
  { to: "/user-roles", title: "User roles" },
  { to: "/revenue-reports", title: "Revenue reports" },
  { to: "/audit-log", title: "Audit log" },
];

const overrideOptions = [
  { value: "available", label: "Available" },
  { value: "occupied", label: "Occupied" },
  { value: "pending", label: "Pending" },
  { value: "unavailable", label: "Unavailable" },
];

export function AdminDashboardPage() {
  const {
    auditLogs,
    gateExceptions,
    overrideLotStatus,
    parkingLots,
    sensorIssues,
    technicalIssues,
    totalSystemStats,
  } = useAppData();
  const [overrideState, setOverrideState] = useState({
    lotId: "",
    nextStatus: "",
    reason: "",
    error: "",
  });

  const chartData = useMemo(
    () =>
      parkingLots.map((lot) => ({
        name: lot.name.replace("Parking ", ""),
        occupied: lot.occupiedSlots,
        available: lot.availableSlots,
      })),
    [parkingLots],
  );

  function closeOverride() {
    setOverrideState({
      lotId: "",
      nextStatus: "",
      reason: "",
      error: "",
    });
  }

  function applyOverride() {
    if (!overrideState.nextStatus) {
      setOverrideState((current) => ({ ...current, error: "Select a status." }));
      return;
    }

    if (!overrideState.reason.trim()) {
      setOverrideState((current) => ({ ...current, error: "Enter a reason." }));
      return;
    }

    const result = overrideLotStatus({
      lotId: overrideState.lotId,
      newStatus: overrideState.nextStatus,
      reason: overrideState.reason,
    });

    if (!result.ok) {
      setOverrideState((current) => ({
        ...current,
        error: result.type === "reason" ? "Enter a reason." : "Override could not be applied.",
      }));
      return;
    }

    closeOverride();
  }

  return (
    <div className="space-y-4">
      <PageHeader eyebrow="Operator Dashboard" title="Operator dashboard" />

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <div className="surface-card p-4">
          <p className="text-sm text-slate-500">Occupied</p>
          <p className="mt-1.5 text-[1.75rem] font-semibold text-slate-900">{totalSystemStats.occupied}</p>
        </div>
        <div className="surface-card p-4">
          <p className="text-sm text-slate-500">Available</p>
          <p className="mt-1.5 text-[1.75rem] font-semibold text-emerald-700">{totalSystemStats.available}</p>
        </div>
        <div className="surface-card p-4">
          <p className="text-sm text-slate-500">Technical issues</p>
          <p className="mt-1.5 text-[1.75rem] font-semibold text-slate-900">
            {technicalIssues.filter((ticket) =>
              ["pending review", "manual intervention required"].includes(ticket.reviewStatus),
            ).length}
          </p>
        </div>
        <div className="surface-card p-4">
          <p className="text-sm text-slate-500">Sensor issues</p>
          <p className="mt-1.5 text-[1.75rem] font-semibold text-slate-900">{sensorIssues.length}</p>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {operationLinks.map((item) => (
          <Link
            key={item.to}
            to={item.to}
            className="surface-card min-w-0 p-4 transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-soft"
          >
            <p className="text-base font-semibold text-slate-900">{item.title}</p>
            <p className="mt-1.5 text-sm font-medium text-brand-700">Open</p>
          </Link>
        ))}
      </div>

      <div className="grid gap-3 xl:grid-cols-[1.2fr_0.8fr]">
        <div className="surface-card p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-slate-900">Live lot status</h2>
            <StatusBadge status="manual">
              {parkingLots.reduce((sum, lot) => sum + lot.overrideCount, 0)} overrides
            </StatusBadge>
          </div>
          <div className="mt-4 max-h-[640px] space-y-3 overflow-y-auto pr-1">
            {parkingLots.map((lot) => (
              <div key={lot.id} className="rounded-3xl border border-slate-200 bg-slate-50 p-3.5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900">{lot.name}</p>
                    <p className="break-words text-sm leading-5 text-slate-500">{lot.accessLabel}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <StatusBadge status={lot.status}>{lot.statusLabel}</StatusBadge>
                    <StatusBadge status={lot.sensorSummary.status}>{lot.sensorSummary.status}</StatusBadge>
                  </div>
                </div>

                <div className="mt-3 grid gap-2.5 sm:grid-cols-4">
                  <div className="rounded-2xl bg-white p-2.5">
                    <p className="text-xs text-slate-400">Occupied</p>
                    <p className="mt-1 font-semibold text-slate-900">{lot.occupiedSlots}</p>
                  </div>
                  <div className="rounded-2xl bg-white p-2.5">
                    <p className="text-xs text-slate-400">Available</p>
                    <p className="mt-1 font-semibold text-emerald-700">{lot.availableSlots}</p>
                  </div>
                  <div className="rounded-2xl bg-white p-2.5">
                    <p className="text-xs text-slate-400">Pending</p>
                    <p className="mt-1 font-semibold text-slate-900">{lot.pendingSlots}</p>
                  </div>
                  <div className="rounded-2xl bg-white p-2.5">
                    <p className="text-xs text-slate-400">Unavailable</p>
                    <p className="mt-1 font-semibold text-slate-900">{lot.unavailableSlots}</p>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  {lot.sensorFaultCount ? (
                    <StatusBadge status="fault">{lot.sensorFaultCount} Fault</StatusBadge>
                  ) : null}
                  {lot.conflictCount ? (
                    <StatusBadge status="pending">{lot.conflictCount} Review</StatusBadge>
                  ) : null}
                  {lot.override ? (
                    <StatusBadge status="manual">Lot overridden</StatusBadge>
                  ) : null}
                </div>

                <div className="mt-3 flex flex-wrap gap-2.5">
                  <Link to={`/lots/${lot.id}`}>
                    <Button variant="secondary">Open lot details</Button>
                  </Link>
                  <Button
                    variant="secondary"
                    onClick={() =>
                      setOverrideState({
                        lotId: lot.id,
                        nextStatus: lot.override?.status ?? "",
                        reason: lot.override?.reason ?? "",
                        error: "",
                      })
                    }
                  >
                    Override lot
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="grid gap-3">
          <div className="surface-card p-4">
            <h2 className="text-lg font-semibold text-slate-900">Occupancy mix</h2>
            <div className="mt-3 h-52">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="occupied" fill="#0b1f4f" radius={[8, 8, 0, 0]} />
                  <Bar dataKey="available" fill="#60a5fa" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="surface-card p-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-slate-900">Technical queue</h2>
              <StatusBadge status="pending">
                {
                  technicalIssues.filter((ticket) =>
                    ["pending review", "manual intervention required"].includes(ticket.reviewStatus),
                  ).length
                }
              </StatusBadge>
            </div>
            <div className="mt-3 max-h-[250px] space-y-3 overflow-y-auto pr-1">
              {technicalIssues.slice(0, 8).map((ticket) => (
                <div key={ticket.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="font-semibold text-slate-900">{ticket.category}</p>
                    <StatusBadge status={ticket.reviewStatus === "approved" ? "available" : "pending"}>
                      {ticket.reviewStatus}
                    </StatusBadge>
                  </div>
                  <p className="mt-1.5 text-sm leading-5 text-slate-500">{ticket.userName} / {ticket.lotName} / {ticket.spotLabel || "-"}</p>
                  <p className="mt-1.5 text-sm leading-5 text-slate-600">{ticket.systemReason}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="surface-card p-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-slate-900">Sensor issues</h2>
              <StatusBadge status="fault">{sensorIssues.length}</StatusBadge>
            </div>
            <div className="mt-3 max-h-[250px] space-y-3 overflow-y-auto pr-1">
              {sensorIssues.slice(0, 8).map((issue) => (
                <div key={issue.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="font-semibold text-slate-900">{issue.lotName} / {issue.spotLabel}</p>
                    <StatusBadge status="fault">{issue.status}</StatusBadge>
                  </div>
                  <p className="mt-1.5 text-sm leading-5 text-slate-600">{issue.reason}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-3 xl:grid-cols-[1.05fr_0.95fr]">
        <div className="surface-card p-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-slate-900">Gate exceptions</h2>
            <StatusBadge status="manual">{gateExceptions.length}</StatusBadge>
          </div>
          <div className="mt-3 max-h-[360px] overflow-auto pb-1">
            <table className="min-w-[860px] text-left text-sm">
              <thead className="text-slate-500">
                <tr>
                  <th className="pb-4 pr-6 font-medium">Gate</th>
                  <th className="pb-4 pr-6 font-medium">Type</th>
                  <th className="pb-4 pr-6 font-medium">Vehicle</th>
                  <th className="pb-4 pr-6 font-medium">Result</th>
                  <th className="pb-4 font-medium">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {gateExceptions.slice(0, 8).map((item) => (
                  <tr key={item.id}>
                    <td className="py-3 pr-6">{item.gate}</td>
                    <td className="py-3 pr-6">{item.type}</td>
                    <td className="py-3 pr-6">{item.vehiclePlate || "-"}</td>
                    <td className="py-3 pr-6">
                      <StatusBadge status="manual">{item.result}</StatusBadge>
                    </td>
                    <td className="py-3 whitespace-nowrap">{formatDateTime(item.timestamp)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="surface-card p-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-slate-900">Audit log</h2>
            <StatusBadge status="manual">{auditLogs.length}</StatusBadge>
          </div>
          <div className="mt-3 max-h-[360px] space-y-3 overflow-y-auto pr-1">
            {auditLogs.slice(0, 12).map((log) => (
              <div key={log.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="font-semibold text-slate-900">{log.action}</p>
                  <p className="text-xs uppercase tracking-[0.16em] text-slate-400">
                    {formatDateTime(log.timestamp)}
                  </p>
                </div>
                <p className="mt-1.5 text-sm leading-5 text-slate-600">
                  {log.user} / {log.targetLot || "System"} / {log.spot || "-"}
                </p>
                <p className="mt-1.5 text-sm leading-5 text-slate-500">{log.result}</p>
                {log.reason ? <p className="mt-1.5 text-sm leading-5 text-slate-500">{log.reason}</p> : null}
              </div>
            ))}
          </div>
        </div>
      </div>

      {overrideState.lotId ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 px-4 py-8">
          <div className="surface-card w-full max-w-lg p-6">
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-brand-700">Lot override</p>
            <h2 className="mt-2 text-2xl font-semibold text-slate-900">
              {parkingLots.find((lot) => lot.id === overrideState.lotId)?.name}
            </h2>

            {overrideState.error ? (
              <div className="mt-5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
                {overrideState.error}
              </div>
            ) : null}

            <div className="mt-5 space-y-4">
              <label className="block space-y-2">
                <span className="text-sm font-medium text-slate-700">New status</span>
                <select
                  value={overrideState.nextStatus}
                  onChange={(event) =>
                    setOverrideState((current) => ({
                      ...current,
                      nextStatus: event.target.value,
                    }))
                  }
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-brand-400"
                >
                  <option value="">Select status</option>
                  {overrideOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      Set to {option.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-2">
                <span className="text-sm font-medium text-slate-700">Reason</span>
                <textarea
                  value={overrideState.reason}
                  onChange={(event) =>
                    setOverrideState((current) => ({
                      ...current,
                      reason: event.target.value,
                    }))
                  }
                  rows={4}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-brand-400"
                />
              </label>
            </div>

            <div className="mt-6 flex flex-wrap justify-end gap-3">
              <Button variant="secondary" onClick={closeOverride}>
                Cancel
              </Button>
              <Button onClick={applyOverride}>Apply override</Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

