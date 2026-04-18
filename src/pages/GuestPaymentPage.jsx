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

function getPricingRule(role, feeRules) {
  if (role === "staff") {
    return {
      rate: feeRules.staff.baseHour,
      label: "Staff hourly",
    };
  }

  if (role === "student") {
    return {
      rate: feeRules.student.baseHour,
      label: "Student hourly",
    };
  }

  return {
    rate: feeRules.guest.baseHour,
    label: "Guest hourly",
  };
}

function estimateGuestFee(session, lostTicket, manualAmount, feeRules, pricingRole = "guest") {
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
  return blocks * getPricingRule(pricingRole, feeRules).rate;
}

function buildGuestBreakdown({
  session,
  lostTicket,
  manualAmount,
  feeRules,
  pricingRole = "guest",
  pricingMode = "Guest pricing",
}) {
  if (!session) {
    return {
      checkOutTime: new Date().toISOString(),
      duration: "-",
      lineItems: [],
      total: 0,
      formula: pricingMode,
    };
  }

  const checkOutTime = new Date().toISOString();
  const minutes = diffMinutes(session.entryTime, checkOutTime);
  const blocks = Math.max(1, Math.ceil(minutes / 60));
  const lineItems = [];
  const pricingRule = getPricingRule(pricingRole, feeRules);

  if (Number(manualAmount) > 0) {
    lineItems.push({
      category: "extra",
      label: "Manual fee",
      amount: Number(manualAmount),
    });
  } else {
    lineItems.push({
      category: "base",
      label: `${pricingRule.label} (${blocks} block${blocks > 1 ? "s" : ""})`,
      amount: blocks * pricingRule.rate,
    });
  }

  if (lostTicket) {
    lineItems.push({
      category: "penalty",
      label: "Lost ticket penalty",
      amount: feeRules.lostTicketPenalty,
    });
  }

  return {
    checkOutTime,
    duration: formatDurationFromMinutes(minutes),
    lineItems,
    total: lineItems.reduce((sum, item) => sum + item.amount, 0),
    formula:
      Number(manualAmount) > 0
        ? `Manual settlement / ${pricingMode}`
        : `${pricingRule.label} / ${pricingMode}`,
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
    userDirectory,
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
  const [verificationEnabled, setVerificationEnabled] = useState(false);
  const [verificationMethod, setVerificationMethod] = useState("member_code");
  const [verificationQuery, setVerificationQuery] = useState("");
  const [selectedVerifiedMemberId, setSelectedVerifiedMemberId] = useState("");
  const [verificationError, setVerificationError] = useState("");

  const gateId = "guest-exit";
  const barrierStatus = barrierStates[gateId]?.status ?? "closed";
  const seededState = location.state ?? null;
  const canVerifyMember = currentUser?.role === "admin";
  const verifiedMember =
    verificationEnabled && selectedVerifiedMemberId
      ? userDirectory.find((user) => user.id === selectedVerifiedMemberId) ?? null
      : null;
  const pricingRole = verifiedMember?.role ?? "guest";
  const pricingMode = verifiedMember
    ? `${verifiedMember.role === "staff" ? "Staff" : "Student"} pricing`
    : "Guest pricing";
  const memberMatches = useMemo(() => {
    const normalizedQuery = verificationQuery.trim().toLowerCase();
    if (!normalizedQuery) {
      return [];
    }

    return userDirectory
      .filter((user) => user.isActive !== false && ["student", "staff"].includes(user.role))
      .filter((user) => {
        if (verificationMethod === "member_code") {
          return user.code?.toLowerCase() === normalizedQuery;
        }

        if (verificationMethod === "card_id") {
          return user.cardId?.toLowerCase() === normalizedQuery;
        }

        if (verificationMethod === "email") {
          return user.email?.toLowerCase() === normalizedQuery;
        }

        return user.name?.toLowerCase().includes(normalizedQuery);
      })
      .slice(0, 8);
  }, [userDirectory, verificationMethod, verificationQuery]);

  const feePreview = useMemo(
    () => estimateGuestFee(lookupSession, lostTicket, manualAmount, feeRules, pricingRole),
    [feeRules, lookupSession, lostTicket, manualAmount, pricingRole],
  );
  const feeBreakdown = useMemo(
    () =>
      buildGuestBreakdown({
        session: lookupSession,
        lostTicket,
        manualAmount,
        feeRules,
        pricingRole,
        pricingMode,
      }),
    [feeRules, lookupSession, lostTicket, manualAmount, pricingMode, pricingRole],
  );
  const activeSession = lookupSession ?? result?.session ?? null;
  const activeBreakdown = result?.breakdown
    ? {
        ...result.breakdown,
        formula: result.breakdown.pricingMode
          ? `${result.breakdown.formula} / ${result.breakdown.pricingMode}`
          : result.breakdown.formula,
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
    setVerificationError("");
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

    if (verificationEnabled && !selectedVerifiedMemberId) {
      setVerificationError("Select a verified member before confirming payment.");
      return;
    }

    setBusy(true);
    const paid = processGuestPayment({
      serial: lookupSession.ticketSerial,
      paymentMethod,
      lostTicket: forceLost,
      vehiclePlate,
      manualAmount,
      verifiedMemberId: verificationEnabled ? selectedVerifiedMemberId : "",
      verificationMethod: verificationEnabled ? verificationMethod : "",
      verificationQuery: verificationEnabled ? verificationQuery : "",
    });

    if (!paid.ok) {
      setStateLabel(
        paid.type === "review_required"
          ? "Review required"
          : paid.type === "verification_failed"
            ? "Verification failed"
            : "No active session",
      );
      setVerificationError(
        paid.type === "verification_failed"
          ? "The verified member could not be confirmed."
          : "",
      );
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
      validationResult: paid.payment.pricingMode
        ? `Payment confirmed / ${paid.payment.pricingMode}`
        : "Payment confirmed and gate opened",
      gateResult: "Barrier open",
    }));
    setResult(paid);
    setReviewTicket(null);
    setLookupSession(null);
    setVerificationError("");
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

  useEffect(() => {
    setVerificationEnabled(false);
    setVerificationMethod("member_code");
    setVerificationQuery("");
    setSelectedVerifiedMemberId("");
    setVerificationError("");
  }, [lookupSession?.sessionId]);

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

            {canVerifyMember && lookupSession ? (
              <div className="mt-5 rounded-3xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm font-semibold text-slate-900">University member verification</p>
                  <label className="inline-flex items-center gap-2 text-sm text-slate-600">
                    <input
                      type="checkbox"
                      checked={verificationEnabled}
                      onChange={(event) => {
                        setVerificationEnabled(event.target.checked);
                        setVerificationError("");
                        if (!event.target.checked) {
                          setVerificationQuery("");
                          setSelectedVerifiedMemberId("");
                        }
                      }}
                    />
                    Forgot official ID
                  </label>
                </div>

                {verificationEnabled ? (
                  <div className="mt-4 space-y-4">
                    <div className="grid gap-3 md:grid-cols-[13rem_minmax(0,1fr)]">
                      <select
                        value={verificationMethod}
                        onChange={(event) => {
                          setVerificationMethod(event.target.value);
                          setSelectedVerifiedMemberId("");
                          setVerificationError("");
                        }}
                        className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-brand-400"
                      >
                        <option value="member_code">Member code</option>
                        <option value="card_id">Card ID</option>
                        <option value="email">Email</option>
                        <option value="name">Name search</option>
                      </select>
                      <input
                        value={verificationQuery}
                        onChange={(event) => {
                          setVerificationQuery(event.target.value);
                          setSelectedVerifiedMemberId("");
                          setVerificationError("");
                        }}
                        placeholder="Find member"
                        className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-brand-400"
                      />
                    </div>

                    {selectedVerifiedMemberId && verifiedMember ? (
                      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                        Verified: {verifiedMember.name} / {verifiedMember.code} / {pricingMode}
                      </div>
                    ) : null}

                    {verificationError ? (
                      <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                        {verificationError}
                      </div>
                    ) : null}

                    {verificationQuery.trim() ? (
                      memberMatches.length ? (
                        <div className="space-y-2">
                          {memberMatches.map((member) => (
                            <button
                              key={member.id}
                              type="button"
                              onClick={() => {
                                setSelectedVerifiedMemberId(member.id);
                                setVerificationError("");
                              }}
                              className={`w-full rounded-2xl border px-4 py-3 text-left transition ${
                                selectedVerifiedMemberId === member.id
                                  ? "border-emerald-300 bg-emerald-50"
                                  : "border-slate-200 bg-white hover:border-brand-200"
                              }`}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-3">
                                <p className="font-semibold text-slate-900">{member.name}</p>
                                <StatusBadge status={member.role === "staff" ? "limited" : "available"}>
                                  {member.role === "staff" ? "Staff" : "Student"}
                                </StatusBadge>
                              </div>
                              <p className="mt-2 text-sm text-slate-500">
                                {member.code} / {member.cardId || "-"} / {member.email}
                              </p>
                            </button>
                          ))}
                        </div>
                      ) : (
                        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-4 py-6 text-center text-sm text-slate-500">
                          No member matched this lookup.
                        </div>
                      )
                    ) : null}
                  </div>
                ) : null}
              </div>
            ) : null}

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
                  <div>
                    <p className="text-xs uppercase tracking-[0.16em] text-slate-400">Pricing mode</p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">
                      {result?.payment?.pricingMode ?? pricingMode}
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
                <div className="panel-muted min-w-0 p-4 md:col-span-2">
                  <p className="text-sm text-slate-500">Pricing mode</p>
                  <p className="mt-2 break-words text-lg font-semibold text-slate-900">
                    {result?.payment?.pricingMode ?? pricingMode}
                  </p>
                  {result?.payment?.verifiedMember?.name || verifiedMember?.name ? (
                    <p className="mt-2 text-sm text-slate-500">
                      Verified member: {result?.payment?.verifiedMember?.name ?? verifiedMember?.name}
                    </p>
                  ) : null}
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
                  {payment.pricingMode ? (
                    <p className="mt-2 text-sm text-slate-500">{payment.pricingMode}</p>
                  ) : null}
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
