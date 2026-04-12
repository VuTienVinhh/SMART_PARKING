import { useMemo, useState } from "react";
import { BarrierIndicator } from "../components/BarrierIndicator";
import { Button } from "../components/Button";
import { OperationTimeline } from "../components/OperationTimeline";
import { PageHeader } from "../components/PageHeader";
import { StatusBadge } from "../components/StatusBadge";
import { useAppData } from "../context/AppStore";
import { formatDateTime } from "../utils/date";

const exceptionTypes = [
  "Invalid card read",
  "Damaged card",
  "Forgot card",
  "Guest ticket issue failure",
  "No active session found",
  "Lost guest ticket",
  "System control failure",
];

export function GateExceptionsPage() {
  const { barrierStates, gateExceptions, recordGateException, setBarrierStatus } = useAppData();
  const [gate, setGate] = useState("entry-main");
  const [type, setType] = useState(exceptionTypes[0]);
  const [vehiclePlate, setVehiclePlate] = useState("");
  const [cardId, setCardId] = useState("");
  const [notes, setNotes] = useState("");
  const [reason, setReason] = useState("");
  const [stateLabel, setStateLabel] = useState("Idle");
  const [timeline, setTimeline] = useState([]);
  const [busy, setBusy] = useState(false);

  const barrierStatus = barrierStates[gate]?.status ?? "closed";

  function appendLog(label, meta) {
    setTimeline((current) => [
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        label,
        meta,
        timestamp: new Date().toISOString(),
      },
      ...current,
    ]);
  }

  async function submitException(payload) {
    setBusy(true);
    setTimeline([]);
    setBarrierStatus(payload.gate, "closed");
    setStateLabel("Reviewing");
    appendLog("Exception opened", payload.type);

    const result = recordGateException(payload);

    if (!result.ok) {
      setStateLabel("Reason required");
      appendLog("Override blocked", "Reason is required");
      setBusy(false);
      return;
    }

    setStateLabel(
      result.exception.result === "Manual intervention required"
        ? "Manual intervention required"
        : "Barrier open",
    );
    appendLog("Manual override", `${payload.gate} / ${payload.type}`);
    setBusy(false);
  }

  const quickScenarios = useMemo(
    () => [
      {
        label: "Manual gate override",
        data: {
          gate: "entry-main",
          type: "Forgot card",
          vehiclePlate: "59A2-123.45",
          cardId: "CARD-2112345",
          notes: "Verified with student ID",
          reason: "Identity verified at gate",
        },
      },
      {
        label: "Lost guest ticket",
        data: {
          gate: "guest-exit",
          type: "Lost guest ticket",
          vehiclePlate: "51G-551.24",
          cardId: "",
          notes: "Plate matched CCTV record",
          reason: "Manual settlement required",
        },
      },
      {
        label: "System control failure",
        data: {
          gate: "manual-gate",
          type: "System control failure",
          vehiclePlate: "51A-000.19",
          cardId: "CARD-ADMIN-01",
          notes: "Operator recorded manual intervention",
          reason: "Controller offline",
        },
      },
    ],
    [],
  );

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Gate Exceptions" title="Gate exceptions" />

      <div className="surface-card p-6">
        <div className="flex flex-wrap gap-3">
          {quickScenarios.map((scenario) => (
            <Button
              key={scenario.label}
              variant="secondary"
              onClick={() => {
                setGate(scenario.data.gate);
                setType(scenario.data.type);
                setVehiclePlate(scenario.data.vehiclePlate);
                setCardId(scenario.data.cardId);
                setNotes(scenario.data.notes);
                setReason(scenario.data.reason);
                submitException(scenario.data);
              }}
              disabled={busy}
            >
              {scenario.label}
            </Button>
          ))}
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.08fr)_minmax(20rem,0.92fr)]">
        <div className="space-y-6">
          <div className="surface-card p-6">
            <div className="grid gap-5 md:grid-cols-2">
              <label className="block space-y-2">
                <span className="text-sm font-medium text-slate-700">Exception type</span>
                <select
                  value={type}
                  onChange={(event) => setType(event.target.value)}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-brand-400"
                >
                  {exceptionTypes.map((item) => (
                    <option key={item} value={item}>{item}</option>
                  ))}
                </select>
              </label>

              <label className="block space-y-2">
                <span className="text-sm font-medium text-slate-700">Gate</span>
                <select
                  value={gate}
                  onChange={(event) => setGate(event.target.value)}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-brand-400"
                >
                  <option value="entry-main">Entry gate</option>
                  <option value="exit-main">Exit gate</option>
                  <option value="guest-entry">Visitor entry</option>
                  <option value="guest-exit">Visitor exit</option>
                  <option value="manual-gate">Manual gate</option>
                </select>
              </label>

              <label className="block space-y-2">
                <span className="text-sm font-medium text-slate-700">Vehicle plate</span>
                <input
                  value={vehiclePlate}
                  onChange={(event) => setVehiclePlate(event.target.value.toUpperCase())}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-brand-400"
                />
              </label>

              <label className="block space-y-2">
                <span className="text-sm font-medium text-slate-700">Card ID</span>
                <input
                  value={cardId}
                  onChange={(event) => setCardId(event.target.value.toUpperCase())}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-brand-400"
                />
              </label>
            </div>

            <div className="mt-5 grid gap-5">
              <label className="block space-y-2">
                <span className="text-sm font-medium text-slate-700">Verification notes</span>
                <textarea
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  rows={3}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-brand-400"
                />
              </label>

              <label className="block space-y-2">
                <span className="text-sm font-medium text-slate-700">Reason</span>
                <textarea
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  rows={4}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-brand-400"
                />
              </label>
            </div>

            <div className="mt-6 grid gap-4 md:grid-cols-[minmax(0,1fr)_18rem]">
              <div className="rounded-3xl border border-slate-200 bg-slate-50 p-5">
                <p className="text-sm font-medium text-slate-500">Status</p>
                <p className="mt-2 text-2xl font-semibold text-slate-900">{stateLabel}</p>
              </div>
              <BarrierIndicator label="Barrier" status={barrierStatus} />
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <Button
                onClick={() =>
                  submitException({
                    gate,
                    type,
                    vehiclePlate,
                    cardId,
                    notes,
                    reason,
                  })
                }
                disabled={busy}
              >
                Override barrier
              </Button>
              <Button variant="secondary" onClick={() => setBarrierStatus(gate, "closed")} disabled={busy}>
                Reset barrier
              </Button>
            </div>
          </div>

          <div className="surface-card p-6">
            <h3 className="text-lg font-semibold text-slate-900">Override history</h3>
            <div className="mt-5 overflow-x-auto pb-1">
              <table className="min-w-[860px] text-left text-sm">
                <thead className="text-slate-500">
                  <tr>
                    <th className="pb-4 pr-6 font-medium">Gate</th>
                    <th className="pb-4 pr-6 font-medium">Type</th>
                    <th className="pb-4 pr-6 font-medium">Vehicle</th>
                    <th className="pb-4 pr-6 font-medium">Card ID</th>
                    <th className="pb-4 pr-6 font-medium">Result</th>
                    <th className="pb-4 font-medium">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {gateExceptions.slice(0, 8).map((item) => (
                    <tr key={item.id}>
                      <td className="py-4 pr-6">{item.gate}</td>
                      <td className="py-4 pr-6">{item.type}</td>
                      <td className="py-4 pr-6">{item.vehiclePlate || "-"}</td>
                      <td className="py-4 pr-6">{item.cardId || "-"}</td>
                      <td className="py-4 pr-6">
                        <StatusBadge status="manual">{item.result}</StatusBadge>
                      </td>
                      <td className="py-4 whitespace-nowrap">{formatDateTime(item.timestamp)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <OperationTimeline items={timeline} />
      </div>
    </div>
  );
}
