import { useEffect, useMemo, useState } from "react";
import { BarrierIndicator } from "../components/BarrierIndicator";
import { Button } from "../components/Button";
import { FeeBreakdownCard } from "../components/FeeBreakdownCard";
import { FeeRulesCard } from "../components/FeeRulesCard";
import { OperationTimeline } from "../components/OperationTimeline";
import { PageHeader } from "../components/PageHeader";
import { useAppData } from "../context/AppStore";
import { useAuth } from "../context/AuthContext";
import { formatCurrency, formatDateTime } from "../utils/date";

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function ExitControlPage() {
  const {
    activeSessions,
    barrierStates,
    feeRules,
    getSpotsForLot,
    memberCards,
    memberCheckIn,
    memberCheckOut,
    parkingLotsById,
    setBarrierStatus,
    userBilling,
  } = useAppData();
  const { currentUser } = useAuth();
  const visibleCards = useMemo(
    () =>
      currentUser?.role === "admin"
        ? memberCards
        : memberCards.filter((card) => card.role === currentUser?.role),
    [currentUser, memberCards],
  );
  const [cardId, setCardId] = useState(visibleCards[0]?.cardId ?? "");
  const [gateId, setGateId] = useState("exit-main");
  const [stateLabel, setStateLabel] = useState("Idle");
  const [timeline, setTimeline] = useState([]);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [queuedScenario, setQueuedScenario] = useState(null);
  const [scanResult, setScanResult] = useState(null);

  const barrierStatus = barrierStates[gateId]?.status ?? "closed";
  const selectedCard = visibleCards.find((card) => card.cardId === cardId) ?? null;
  const currentSession = activeSessions.find(
    (session) => session.cardId === cardId && session.status === "In parking lot",
  );
  const billingSummary = selectedCard ? userBilling[selectedCard.userId] : null;
  const currentSpot = currentSession ? getSpotsForLot(currentSession.lotId).find((spot) => spot.id === currentSession.spotId) : null;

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

  async function ensureScenarioSession(nextCardId = cardId) {
    const nextCard = memberCards.find((card) => card.cardId === nextCardId) ?? null;
    const existing = activeSessions.find(
      (session) => session.cardId === nextCardId && session.status === "In parking lot",
    );

    if (existing) {
      return existing;
    }

    const seeded = memberCheckIn({
      cardId: nextCardId,
      lotId: nextCard?.role === "staff" ? "p2" : "p1",
      gateId: "entry-main",
      entryTime: new Date(Date.now() - 95 * 60 * 1000).toISOString(),
    });

    return seeded.ok ? seeded.session : null;
  }

  async function runCheckout(mode = "normal", overrides = {}) {
    const nextCardId = overrides.cardId ?? cardId;
    const nextGateId = overrides.gateId ?? gateId;
    const nextCard = memberCards.find((card) => card.cardId === nextCardId) ?? null;
    const scanTime = new Date().toISOString();
    setBusy(true);
    setResult(null);
    setTimeline([]);
    setScanResult({
      scannedCardId: nextCardId,
      userName: nextCard?.name ?? "Unknown card",
      role: nextCard?.role ?? "Unknown",
      scanTime,
      validationResult: "Reading scanner input",
    });
    setCardId(nextCardId);
    setGateId(nextGateId);
    setBarrierStatus(nextGateId, "closed");
    setStateLabel("Scanning card");
    appendLog("Card received", nextCardId || "No card selected");
    await wait(400);

    const lookupSession = activeSessions.find(
      (session) => session.cardId === nextCardId && session.status === "In parking lot",
    );

    if (!lookupSession) {
      setStateLabel("No active session");
      setScanResult((current) => ({
        ...current,
        validationResult: "No active session found",
      }));
      appendLog("Lookup failed", "No active session found");
      const checkout = memberCheckOut({ cardId: nextCardId, gateId: nextGateId });
      if (!checkout.ok) {
        appendLog(
          "Review ticket created",
          checkout.ticket?.category ?? "Technical review required",
        );
        setResult(checkout.ticket ? { technicalTicket: checkout.ticket } : null);
      }
      setBusy(false);
      return;
    }

    appendLog(
      "Session found",
      `${parkingLotsById[lookupSession.lotId]?.name} / ${formatDateTime(lookupSession.entryTime)}`,
    );
    setStateLabel("Session found");
    setScanResult((current) => ({
      ...current,
      userName: lookupSession.userName,
      role: lookupSession.role,
      lotName: parkingLotsById[lookupSession.lotId]?.name,
      spotLabel: lookupSession.spotLabel,
      checkInTime: lookupSession.entryTime,
      validationResult: "Active session recognized",
      sessionId: lookupSession.sessionId,
    }));
    await wait(300);

    const checkout = memberCheckOut({ cardId: nextCardId, gateId: nextGateId });

    if (!checkout.ok) {
      setStateLabel(checkout.type === "review_required" ? "Review required" : "No active session");
      setScanResult((current) => ({
        ...current,
        validationResult: checkout.ticket?.systemReason ?? "Session could not be finalized",
      }));
      appendLog(
        "Checkout blocked",
        checkout.ticket?.systemReason ?? "Session could not be finalized",
      );
      setResult(checkout.ticket ? { technicalTicket: checkout.ticket } : null);
      setBusy(false);
      return;
    }

    setStateLabel("Fee calculated");
    setScanResult((current) => ({
      ...current,
      checkOutTime: checkout.session.exitTime,
      duration: checkout.session.duration,
      gateResult: "Gate approved",
      validationResult: "Fee calculated and gate approved",
    }));
    appendLog("Fee calculated", formatCurrency(checkout.billing.total));
    await wait(250);
    setBarrierStatus(nextGateId, "opening");
    appendLog("Barrier opening", nextGateId);
    await wait(350);
    setBarrierStatus(nextGateId, "open");
    appendLog("Exit granted", checkout.session.userName);
    setStateLabel("Exit granted");
    setResult(checkout);
    setBusy(false);
  }

  const scenarioButtons = useMemo(
    () => [
      {
        label: "Valid card exit",
        onClick: async () => {
          const nextCardId = visibleCards[0]?.cardId ?? "";
          const session = await ensureScenarioSession(nextCardId);
          if (session) {
            setQueuedScenario({ mode: "normal", cardId: nextCardId });
          }
        },
      },
      {
        label: "Sensor fault exit",
        onClick: () => {
          const sensorSession = activeSessions.find((session) => {
            const spot = getSpotsForLot(session.lotId).find((item) => item.id === session.spotId);
            return spot?.sensorFault;
          });

          if (sensorSession) {
            runCheckout("normal", { cardId: sensorSession.cardId });
          }
        },
      },
      {
        label: "Override conflict exit",
        onClick: () => {
          const conflictSession = activeSessions.find((session) => session.conflict?.type === "override_conflict");
          if (conflictSession) {
            runCheckout("normal", { cardId: conflictSession.cardId });
          }
        },
      },
      {
        label: "No active session",
        onClick: () =>
          runCheckout("no-session", {
            cardId:
              visibleCards.find(
                (card) =>
                  !activeSessions.some(
                    (session) =>
                      session.cardId === card.cardId && session.status === "In parking lot",
                  ),
              )?.cardId ?? visibleCards[0]?.cardId ?? "",
          }),
      },
    ],
    [activeSessions, getSpotsForLot, visibleCards],
  );

  useEffect(() => {
    if (!queuedScenario || busy) {
      return;
    }

    const sessionReady = activeSessions.some(
      (session) =>
        session.cardId === queuedScenario.cardId && session.status === "In parking lot",
    );

    if (!sessionReady) {
      return;
    }

    setQueuedScenario(null);
    runCheckout(queuedScenario.mode, { cardId: queuedScenario.cardId });
  }, [activeSessions, busy, queuedScenario]);

  return (
    <div className="space-y-4">
      <PageHeader eyebrow="Exit Control" title="Exit control" />

      <div className="surface-card p-6">
        <div className="flex flex-wrap gap-3">
          {scenarioButtons.map((scenario) => (
            <Button key={scenario.label} variant="secondary" onClick={scenario.onClick} disabled={busy}>
              {scenario.label}
            </Button>
          ))}
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.08fr)_minmax(20rem,0.92fr)]">
        <div className="space-y-6">
          <div className="surface-card min-w-0 p-6">
            <div className="grid gap-5 md:grid-cols-2">
              <label className="block space-y-2">
                <span className="text-sm font-medium text-slate-700">Scanner input</span>
                <select
                  value={cardId}
                  onChange={(event) => setCardId(event.target.value)}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-brand-400"
                >
                  {visibleCards.map((card) => (
                    <option key={card.cardId} value={card.cardId}>
                      {card.cardId} - {card.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-2">
                <span className="text-sm font-medium text-slate-700">Gate</span>
                <select
                  value={gateId}
                  onChange={(event) => setGateId(event.target.value)}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-brand-400"
                >
                  <option value="exit-main">Exit gate</option>
                </select>
              </label>
            </div>

            {scanResult ? (
              <div className="mt-5 rounded-3xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm font-semibold text-slate-900">Scanner result</p>
                  <p className="text-xs uppercase tracking-[0.16em] text-slate-400">
                    {formatDateTime(scanResult.scanTime)}
                  </p>
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div>
                    <p className="text-xs uppercase tracking-[0.16em] text-slate-400">Scanned card ID</p>
                    <p className="mt-1 break-words text-sm font-semibold text-slate-900">{scanResult.scannedCardId}</p>
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-[0.16em] text-slate-400">User</p>
                    <p className="mt-1 break-words text-sm font-semibold text-slate-900">{scanResult.userName}</p>
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-[0.16em] text-slate-400">Role</p>
                    <p className="mt-1 capitalize text-sm font-semibold text-slate-900">{scanResult.role}</p>
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-[0.16em] text-slate-400">Session</p>
                    <p className="mt-1 break-words text-sm font-semibold text-slate-900">{scanResult.sessionId ?? "-"}</p>
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-[0.16em] text-slate-400">Lot</p>
                    <p className="mt-1 break-words text-sm font-semibold text-slate-900">{scanResult.lotName ?? "-"}</p>
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-[0.16em] text-slate-400">Spot</p>
                    <p className="mt-1 break-words text-sm font-semibold text-slate-900">{scanResult.spotLabel ?? "-"}</p>
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-[0.16em] text-slate-400">Check-in</p>
                    <p className="mt-1 break-words text-sm font-semibold text-slate-900">
                      {scanResult.checkInTime ? formatDateTime(scanResult.checkInTime) : "-"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-[0.16em] text-slate-400">Validation</p>
                    <p className="mt-1 break-words text-sm font-semibold text-slate-900">{scanResult.validationResult}</p>
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-[0.16em] text-slate-400">Check-out</p>
                    <p className="mt-1 break-words text-sm font-semibold text-slate-900">
                      {scanResult.checkOutTime ? formatDateTime(scanResult.checkOutTime) : "-"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-[0.16em] text-slate-400">Duration</p>
                    <p className="mt-1 break-words text-sm font-semibold text-slate-900">
                      {scanResult.duration ?? "-"}
                    </p>
                  </div>
                  <div className="sm:col-span-2">
                    <p className="text-xs uppercase tracking-[0.16em] text-slate-400">Gate result</p>
                    <p className="mt-1 break-words text-sm font-semibold text-slate-900">
                      {scanResult.gateResult ?? "Waiting for review"}
                    </p>
                  </div>
                </div>
              </div>
            ) : null}

            <div className="mt-6 grid gap-4 md:grid-cols-[minmax(0,1fr)_18rem]">
              <div className="rounded-3xl border border-slate-200 bg-slate-50 p-5">
                <p className="text-sm font-medium text-slate-500">Status</p>
                <p className="mt-2 text-2xl font-semibold text-slate-900">{stateLabel}</p>
                {result?.session ? (
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <div>
                      <p className="text-xs uppercase tracking-[0.16em] text-slate-400">Duration</p>
                      <p className="mt-1 text-sm font-semibold text-slate-900">{result.session.duration}</p>
                    </div>
                    <div>
                      <p className="text-xs uppercase tracking-[0.16em] text-slate-400">Fee</p>
                        <p className="mt-1 text-sm font-semibold text-slate-900">{formatCurrency(result.billing.total)}</p>
                      </div>
                    <div>
                      <p className="text-xs uppercase tracking-[0.16em] text-slate-400">Billing</p>
                      <p className="mt-1 text-sm font-semibold text-slate-900">{result.billing.paymentStatus}</p>
                    </div>
                    <div>
                      <p className="text-xs uppercase tracking-[0.16em] text-slate-400">Exit time</p>
                      <p className="mt-1 text-sm font-semibold text-slate-900">{formatDateTime(result.session.exitTime)}</p>
                    </div>
                  </div>
                ) : null}
                {result?.technicalTicket ? (
                  <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-700">
                    {result.technicalTicket.systemReason}
                  </div>
                ) : null}
              </div>

              <BarrierIndicator label="Exit barrier" status={barrierStatus} />
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <Button onClick={() => runCheckout("normal")} disabled={busy}>
                Scan card
              </Button>
              <Button variant="secondary" onClick={() => setBarrierStatus(gateId, "closed")} disabled={busy}>
                Reset barrier
              </Button>
            </div>
          </div>

          <div className="surface-card p-6">
            <h3 className="text-lg font-semibold text-slate-900">Recognized session</h3>
            {currentSession ? (
              <div className="mt-5 grid gap-3 md:grid-cols-2">
                <div className="panel-muted min-w-0 p-4">
                  <p className="text-sm text-slate-500">Lot</p>
                  <p className="mt-2 break-words text-lg font-semibold text-slate-900">
                    {parkingLotsById[currentSession.lotId]?.name}
                  </p>
                </div>
                <div className="panel-muted min-w-0 p-4">
                  <p className="text-sm text-slate-500">Entry time</p>
                  <p className="mt-2 text-lg font-semibold text-slate-900">
                    {formatDateTime(currentSession.entryTime)}
                  </p>
                </div>
                <div className="panel-muted min-w-0 p-4">
                  <p className="text-sm text-slate-500">Spot</p>
                  <p className="mt-2 break-words text-lg font-semibold text-slate-900">
                    {currentSession.spotLabel}
                  </p>
                </div>
                <div className="panel-muted min-w-0 p-4">
                  <p className="text-sm text-slate-500">Spot state</p>
                  <p className="mt-2 break-words text-lg font-semibold text-slate-900">
                    {currentSpot?.sensorFault ? "Sensor fault hold" : currentSession.conflict ? "Override conflict" : currentSpot?.status ?? "-"}
                  </p>
                </div>
              </div>
            ) : (
              <div className="mt-5 rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-4 py-10 text-center text-sm text-slate-500">
                No active session.
              </div>
            )}
          </div>

          <div className="surface-card p-6">
            <h3 className="text-lg font-semibold text-slate-900">Billing summary</h3>
            <div className="mt-5 grid gap-3 md:grid-cols-2">
              <div className="panel-muted min-w-0 p-4">
                <p className="text-sm text-slate-500">Member</p>
                <p className="mt-2 break-words text-lg font-semibold text-slate-900">{selectedCard?.name}</p>
              </div>
              <div className="panel-muted min-w-0 p-4">
                <p className="text-sm text-slate-500">Total due</p>
                <p className="mt-2 text-lg font-semibold text-slate-900">
                  {formatCurrency(billingSummary?.totalDue ?? 0)}
                </p>
              </div>
            </div>
            {result?.billing ? <FeeBreakdownCard className="mt-5 border-none p-0 shadow-none" data={{ ...result.billing, checkInTime: result.session.entryTime, checkOutTime: result.session.exitTime }} /> : null}
          </div>

          <FeeRulesCard feeRules={feeRules} />
        </div>

        <OperationTimeline items={timeline} />
      </div>
    </div>
  );
}
