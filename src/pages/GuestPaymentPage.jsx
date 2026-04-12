import { useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import { BarrierIndicator } from "../components/BarrierIndicator";
import { Button } from "../components/Button";
import { FeeBreakdownCard } from "../components/FeeBreakdownCard";
import { FeeRulesCard } from "../components/FeeRulesCard";
import { OperationTimeline } from "../components/OperationTimeline";
import { PageHeader } from "../components/PageHeader";
import { StatusBadge } from "../components/StatusBadge";
import { useAppData } from "../context/AppStore";
import { useAuth } from "../context/AuthContext";
import { diffMinutes, formatCurrency, formatDateTime, formatDurationFromMinutes } from "../utils/date";

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function estimateGuestFee(session, lostTicket, manualAmount, feeRules) {
  if (!session) {
    return 0;
  }

  if (Number(manualAmount) > 0) {
    return Number(manualAmount);
  }

  if (lostTicket) {
    return feeRules.lostTicketPenalty;
  }

  const minutes = diffMinutes(session.entryTime, new Date().toISOString());
  const blocks = Math.max(1, Math.ceil(minutes / 60));
  return blocks * feeRules.guest.baseHour;
}

function buildGuestBreakdown({ session, lostTicket, manualAmount, feeRules }) {
  if (!session) {
    return {
      checkOutTime: new Date().toISOString(),
      duration: "-",
      lineItems: [],
      total: 0,
    };
  }

  const checkOutTime = new Date().toISOString();
  const minutes = diffMinutes(session.entryTime, checkOutTime);
  const blocks = Math.max(1, Math.ceil(minutes / 60));
  const lineItems = [];

  if (Number(manualAmount) > 0) {
    lineItems.push({
      label: "Manual fee",
      amount: Number(manualAmount),
    });
  } else {
    lineItems.push({
      label: `Guest hourly (${blocks} block${blocks > 1 ? "s" : ""})`,
      amount: blocks * feeRules.guest.baseHour,
    });
  }

  if (lostTicket) {
    lineItems.push({
      label: "Lost ticket penalty",
      amount: feeRules.lostTicketPenalty,
    });
  }

  return {
    checkOutTime,
    duration: formatDurationFromMinutes(minutes),
    lineItems,
    total: lineItems.reduce((sum, item) => sum + item.amount, 0),
  };
}

export function GuestPaymentPage() {
  const {
    activeSessions,
    barrierStates,
    feeRules,
    guestPayments,
    issueGuestTicket,
    parkingLotsById,
    processGuestPayment,
    setBarrierStatus,
  } = useAppData();
  const { currentUser } = useAuth();
  const location = useLocation();
  const [serial, setSerial] = useState("");
  const [vehiclePlate, setVehiclePlate] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [manualAmount, setManualAmount] = useState("");
  const [lostTicket, setLostTicket] = useState(false);
  const [lookupSession, setLookupSession] = useState(null);
  const [stateLabel, setStateLabel] = useState("Idle");
  const [timeline, setTimeline] = useState([]);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [reviewTicket, setReviewTicket] = useState(null);
  const [queuedLookup, setQueuedLookup] = useState(null);
  const [scanResult, setScanResult] = useState(null);

  const gateId = "guest-exit";
  const barrierStatus = barrierStates[gateId]?.status ?? "closed";
  const seededState = location.state ?? null;

  const feePreview = useMemo(
    () => estimateGuestFee(lookupSession, lostTicket, manualAmount, feeRules),
    [feeRules, lookupSession, lostTicket, manualAmount],
  );
  const feeBreakdown = useMemo(
    () => buildGuestBreakdown({ session: lookupSession, lostTicket, manualAmount, feeRules }),
    [feeRules, lookupSession, lostTicket, manualAmount],
  );
  const activeSession = lookupSession ?? result?.session ?? null;
  const activeBreakdown = result?.breakdown
    ? {
        ...result.breakdown,
        checkOutTime: result.session?.exitTime ?? result.breakdown.checkOutTime,
      }
    : feeBreakdown;
  const durationPreview = feeBreakdown.duration;
  const visiblePayments = useMemo(
    () =>
      currentUser?.role === "guest"
        ? guestPayments.filter(
            (payment) =>
              payment.vehiclePlate === currentUser.vehiclePlate ||
              payment.ticketSerial === lookupSession?.ticketSerial,
          )
        : guestPayments,
    [currentUser, guestPayments, lookupSession],
  );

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

  async function ensureScenarioGuestSession() {
    const existing = activeSessions.find((session) => session.role === "guest" && session.status === "In parking lot");
    if (existing) {
      return existing;
    }

    const issued = issueGuestTicket({
      visitorName: "Guest Visitor",
      vehiclePlate: "51G-551.24",
      ticketType: "QR paper ticket",
      lotId: "p1",
      gateId: "guest-entry",
      issuedAt: new Date(Date.now() - 130 * 60 * 1000).toISOString(),
    });

    return issued.ok ? issued.session : null;
  }

  async function handleLookup(forceLost = lostTicket, overrides = {}) {
    const nextSerial = overrides.serial ?? serial;
    const nextVehiclePlate = overrides.vehiclePlate ?? vehiclePlate;
    setBusy(true);
    setTimeline([]);
    setResult(null);
    setReviewTicket(null);
    setSerial(nextSerial);
    setVehiclePlate(nextVehiclePlate);
    setLostTicket(forceLost);
    setBarrierStatus(gateId, "closed");
    setStateLabel("Scanning ticket");
    setScanResult({
      scannedSerial: forceLost ? "-" : nextSerial.trim().toUpperCase() || "-",
      vehiclePlate: nextVehiclePlate.trim().toUpperCase() || "-",
      scanTime: new Date().toISOString(),
      validationResult: forceLost ? "Looking up by vehicle plate" : "Reading ticket scanner",
    });
    appendLog("Ticket received", forceLost ? nextVehiclePlate || "No plate" : nextSerial || "No serial");
    await wait(350);

    const session = activeSessions.find((item) => {
      if (item.role !== "guest" || item.status !== "In parking lot") {
        return false;
      }

      if (forceLost) {
        return item.vehiclePlate === nextVehiclePlate.trim().toUpperCase();
      }

      return item.ticketSerial?.toLowerCase() === nextSerial.trim().toLowerCase();
    });

    if (!session) {
      setLookupSession(null);
      setStateLabel("No active session");
      setScanResult((current) => ({
        ...current,
        validationResult: "Ticket not recognized",
      }));
      appendLog("Lookup failed", "No guest session found");
      setBusy(false);
      return;
    }

    const nextBreakdown = buildGuestBreakdown({
      session,
      lostTicket: forceLost,
      manualAmount,
      feeRules,
    });
    setLookupSession(session);
    setStateLabel("Fee ready");
    setScanResult((current) => ({
      ...current,
      scannedSerial: session.ticketSerial,
      vehiclePlate: session.vehiclePlate,
      guestName: session.userName,
      lotName: parkingLotsById[session.lotId]?.name,
      spotLabel: session.spotLabel,
      checkInTime: session.entryTime,
      checkOutTime: nextBreakdown.checkOutTime,
      duration: nextBreakdown.duration,
      validationResult: "Active guest session recognized",
    }));
    appendLog("Session found", `${session.ticketSerial} / ${session.vehiclePlate}`);
    appendLog("Fee calculated", formatCurrency(nextBreakdown.total));
    setBusy(false);
  }

  async function handleConfirmPayment(forceLost = lostTicket) {
    if (!lookupSession) {
      return;
    }

    setBusy(true);
    const paid = processGuestPayment({
      serial: lookupSession.ticketSerial,
      paymentMethod,
      lostTicket: forceLost,
      vehiclePlate,
      manualAmount,
    });

    if (!paid.ok) {
      setStateLabel(paid.type === "review_required" ? "Review required" : "No active session");
      setReviewTicket(paid.ticket ?? null);
      appendLog("Payment blocked", paid.ticket?.systemReason ?? "Session could not be finalized");
      setBusy(false);
      return;
    }

    await wait(250);
    setBarrierStatus(gateId, "opening");
    appendLog("Barrier opening", gateId);
    await wait(350);
    setBarrierStatus(gateId, "open");
    appendLog("Payment confirmed", `${paid.payment.method} / ${formatCurrency(paid.payment.amount)}`);
    setStateLabel("Exit granted");
    setScanResult((current) => ({
      ...current,
      checkOutTime: paid.session.exitTime,
      duration: paid.session.duration,
      validationResult: "Payment confirmed and gate opened",
      gateResult: "Barrier open",
    }));
    setResult(paid);
    setReviewTicket(null);
    setLookupSession(null);
    setBusy(false);
  }

  useEffect(() => {
    if (!queuedLookup || busy) {
      return;
    }

    const sessionReady = activeSessions.some((item) => {
      if (item.role !== "guest" || item.status !== "In parking lot") {
        return false;
      }

      if (queuedLookup.lostTicket) {
        return item.vehiclePlate === queuedLookup.vehiclePlate;
      }

      return item.ticketSerial === queuedLookup.serial;
    });

    if (!sessionReady) {
      return;
    }

    setQueuedLookup(null);
    handleLookup(queuedLookup.lostTicket, queuedLookup);
  }, [activeSessions, busy, queuedLookup]);

  useEffect(() => {
    if (!seededState) {
      return;
    }

    if (seededState.ticketSerial || seededState.vehiclePlate) {
      setQueuedLookup({
        lostTicket: Boolean(seededState.lostTicket),
        serial: seededState.ticketSerial ?? "",
        vehiclePlate: seededState.vehiclePlate ?? "",
      });
    }
  }, [seededState]);

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Guest Payment" title="Guest payment" />

      {currentUser?.role === "admin" ? (
      <div className="surface-card p-6">
        <div className="flex flex-wrap gap-3">
          <Button
            variant="secondary"
            onClick={async () => {
              const session = await ensureScenarioGuestSession();
              if (session) {
                setQueuedLookup({
                  lostTicket: false,
                  serial: session.ticketSerial,
                  vehiclePlate: session.vehiclePlate,
                });
              }
            }}
            disabled={busy}
          >
            Printed ticket scan
          </Button>
          <Button
            variant="secondary"
            onClick={async () => {
              const session = await ensureScenarioGuestSession();
              if (session) {
                setQueuedLookup({
                  lostTicket: true,
                  serial: "",
                  vehiclePlate: session.vehiclePlate,
                });
              }
            }}
            disabled={busy}
          >
            Lost guest ticket
          </Button>
        </div>
      </div>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.08fr)_minmax(20rem,0.92fr)]">
        <div className="space-y-6">
          <div className="surface-card p-6">
            <div className="grid gap-5 md:grid-cols-2">
              <label className="block space-y-2">
                <span className="text-sm font-medium text-slate-700">Ticket scanner input</span>
                <input
                  value={serial}
                  onChange={(event) => setSerial(event.target.value.toUpperCase())}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-brand-400"
                />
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
                <span className="text-sm font-medium text-slate-700">Payment method</span>
                <select
                  value={paymentMethod}
                  onChange={(event) => setPaymentMethod(event.target.value)}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-brand-400"
                >
                  <option value="cash">Cash</option>
                  <option value="qr">QR payment</option>
                  <option value="bank-transfer">Bank transfer confirmation</option>
                </select>
              </label>

              <label className="block space-y-2">
                <span className="text-sm font-medium text-slate-700">Manual fee</span>
                <input
                  value={manualAmount}
                  onChange={(event) => setManualAmount(event.target.value)}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-brand-400"
                  placeholder="Optional"
                />
              </label>
            </div>

            <label className="mt-5 flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
              <input type="checkbox" checked={lostTicket} onChange={(event) => setLostTicket(event.target.checked)} />
              Lost ticket
            </label>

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
                    <p className="text-xs uppercase tracking-[0.16em] text-slate-400">Scanned serial</p>
                    <p className="mt-1 break-words text-sm font-semibold text-slate-900">
                      {scanResult.scannedSerial}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-[0.16em] text-slate-400">Vehicle plate</p>
                    <p className="mt-1 break-words text-sm font-semibold text-slate-900">
                      {scanResult.vehiclePlate}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-[0.16em] text-slate-400">Guest</p>
                    <p className="mt-1 break-words text-sm font-semibold text-slate-900">
                      {scanResult.guestName ?? "-"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-[0.16em] text-slate-400">Lot / Spot</p>
                    <p className="mt-1 break-words text-sm font-semibold text-slate-900">
                      {scanResult.lotName ? `${scanResult.lotName} / ${scanResult.spotLabel}` : "-"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-[0.16em] text-slate-400">Check-in</p>
                    <p className="mt-1 break-words text-sm font-semibold text-slate-900">
                      {scanResult.checkInTime ? formatDateTime(scanResult.checkInTime) : "-"}
                    </p>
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
                    <p className="text-xs uppercase tracking-[0.16em] text-slate-400">Validation</p>
                    <p className="mt-1 break-words text-sm font-semibold text-slate-900">
                      {scanResult.validationResult}
                    </p>
                  </div>
                  {scanResult.gateResult ? (
                    <div className="sm:col-span-2">
                      <p className="text-xs uppercase tracking-[0.16em] text-slate-400">Gate result</p>
                      <p className="mt-1 break-words text-sm font-semibold text-slate-900">
                        {scanResult.gateResult}
                      </p>
                    </div>
                  ) : null}
                </div>
              </div>
            ) : null}

            <div className="mt-6 grid gap-4 md:grid-cols-[minmax(0,1fr)_18rem]">
              <div className="rounded-3xl border border-slate-200 bg-slate-50 p-5">
                <p className="text-sm font-medium text-slate-500">Status</p>
                <p className="mt-2 text-2xl font-semibold text-slate-900">{stateLabel}</p>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {activeSession ? (
                    <>
                      <div>
                        <p className="text-xs uppercase tracking-[0.16em] text-slate-400">Lot</p>
                        <p className="mt-1 text-sm font-semibold text-slate-900">
                          {parkingLotsById[activeSession.lotId]?.name}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs uppercase tracking-[0.16em] text-slate-400">Spot</p>
                        <p className="mt-1 text-sm font-semibold text-slate-900">{activeSession.spotLabel}</p>
                      </div>
                    </>
                  ) : null}
                  <div>
                    <p className="text-xs uppercase tracking-[0.16em] text-slate-400">Duration</p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">
                      {result?.session?.duration ?? durationPreview}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-[0.16em] text-slate-400">Fee</p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">
                      {formatCurrency(activeBreakdown.total || feePreview)}
                    </p>
                  </div>
                  {activeSession ? (
                    <div>
                      <p className="text-xs uppercase tracking-[0.16em] text-slate-400">Check-out</p>
                      <p className="mt-1 text-sm font-semibold text-slate-900">
                        {formatDateTime(activeBreakdown.checkOutTime)}
                      </p>
                    </div>
                  ) : null}
                  {result?.payment ? (
                    <>
                      <div>
                        <p className="text-xs uppercase tracking-[0.16em] text-slate-400">Payment</p>
                        <p className="mt-1 text-sm font-semibold text-slate-900">{result.payment.method}</p>
                      </div>
                      <div>
                        <p className="text-xs uppercase tracking-[0.16em] text-slate-400">Completed</p>
                        <p className="mt-1 text-sm font-semibold text-slate-900">{formatDateTime(result.payment.createdAt)}</p>
                      </div>
                    </>
                  ) : null}
                </div>
              </div>

              <BarrierIndicator label="Exit barrier" status={barrierStatus} />
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <Button onClick={() => handleLookup(lostTicket)} disabled={busy}>
                  Scan ticket
              </Button>
              <Button variant="secondary" onClick={() => handleConfirmPayment(lostTicket)} disabled={busy || !lookupSession}>
                Confirm payment
              </Button>
              <Button variant="secondary" onClick={() => setBarrierStatus(gateId, "closed")} disabled={busy}>
                Reset barrier
              </Button>
            </div>
          </div>

          <div className="surface-card p-6">
            <h3 className="text-lg font-semibold text-slate-900">Recognized session</h3>
            {activeSession ? (
              <div className="mt-5 grid gap-3 md:grid-cols-2">
                <div className="panel-muted min-w-0 p-4">
                  <p className="text-sm text-slate-500">Ticket</p>
                  <p className="mt-2 text-lg font-semibold text-slate-900">{activeSession.ticketSerial}</p>
                </div>
                <div className="panel-muted min-w-0 p-4">
                  <p className="text-sm text-slate-500">Vehicle</p>
                  <p className="mt-2 text-lg font-semibold text-slate-900">{activeSession.vehiclePlate}</p>
                </div>
                <div className="panel-muted min-w-0 p-4">
                  <p className="text-sm text-slate-500">Lot / Spot</p>
                  <p className="mt-2 text-lg font-semibold text-slate-900">
                    {parkingLotsById[activeSession.lotId]?.name} / {activeSession.spotLabel}
                  </p>
                </div>
                <div className="panel-muted min-w-0 p-4">
                  <p className="text-sm text-slate-500">Check-in</p>
                  <p className="mt-2 text-lg font-semibold text-slate-900">{formatDateTime(activeSession.entryTime)}</p>
                </div>
                <div className="panel-muted min-w-0 p-4">
                  <p className="text-sm text-slate-500">Check-out</p>
                  <p className="mt-2 text-lg font-semibold text-slate-900">{formatDateTime(activeBreakdown.checkOutTime)}</p>
                </div>
                <div className="panel-muted min-w-0 p-4">
                  <p className="text-sm text-slate-500">Duration</p>
                  <p className="mt-2 text-lg font-semibold text-slate-900">
                    {result?.session?.duration ?? activeBreakdown.duration}
                  </p>
                </div>
              </div>
            ) : (
              <div className="mt-5 rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-4 py-10 text-center text-sm text-slate-500">
                No guest session loaded.
              </div>
            )}
          </div>

          <FeeBreakdownCard
            data={{
              ...activeBreakdown,
              checkInTime: activeSession?.entryTime,
              checkOutTime: activeBreakdown.checkOutTime,
            }}
          />

          <FeeRulesCard feeRules={feeRules} />

          {reviewTicket ? (
            <div className="surface-card p-6">
              <h3 className="text-lg font-semibold text-slate-900">Review ticket</h3>
              <div className="mt-5 rounded-3xl border border-amber-200 bg-amber-50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="font-semibold text-amber-800">{reviewTicket.category}</p>
                  <StatusBadge status="pending">{reviewTicket.reviewStatus}</StatusBadge>
                </div>
                <p className="mt-3 text-sm leading-6 text-amber-800">{reviewTicket.systemReason}</p>
              </div>
            </div>
          ) : null}

          <div className="surface-card p-6">
            <h3 className="text-lg font-semibold text-slate-900">Recent guest payments</h3>
            <div className="mt-5 space-y-3">
              {visiblePayments.slice(0, 5).map((payment) => (
                <div key={payment.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900">{payment.ticketSerial}</p>
                      <p className="break-words text-sm text-slate-500">{payment.vehiclePlate}</p>
                    </div>
                    <StatusBadge status="available">Paid</StatusBadge>
                  </div>
                  <p className="mt-3 text-sm text-slate-500">
                    {payment.method} / {formatCurrency(payment.amount)} / {formatDateTime(payment.createdAt)}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <OperationTimeline items={timeline} />
      </div>
    </div>
  );
}
