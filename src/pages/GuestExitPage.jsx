import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "../components/Button";
import { FeeBreakdownCard } from "../components/FeeBreakdownCard";
import { PageHeader } from "../components/PageHeader";
import { StatusBadge } from "../components/StatusBadge";
import { useAppData } from "../context/AppStore";
import { useAuth } from "../context/AuthContext";
import { diffMinutes, formatCurrency, formatDateTime, formatDurationFromMinutes } from "../utils/date";
import { parkingLotsById } from "../data/mockData";

function calculateGuestPreview(session, guestBaseHour) {
  if (!session) {
    return {
      duration: "-",
      amount: 0,
    };
  }

  const minutes = diffMinutes(session.entryTime, new Date().toISOString());
  const blocks = Math.max(1, Math.ceil(minutes / 60));
  return {
    duration: formatDurationFromMinutes(minutes),
    amount: blocks * guestBaseHour,
  };
}

export function GuestExitPage() {
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const { activeSessions, feeRules, getGuestSessionBySerial, getGuestTicketsForCurrentUser, technicalIssues } = useAppData();
  const [serial, setSerial] = useState("");
  const [stateLabel, setStateLabel] = useState("Idle");
  const [lookupSession, setLookupSession] = useState(null);
  const [scanResult, setScanResult] = useState(null);

  const guestTickets = getGuestTicketsForCurrentUser?.() ?? [];
  const activeGuestSession = useMemo(
    () =>
      activeSessions.find(
        (session) => session.role === "guest" && session.userId === currentUser?.id,
      ) ?? null,
    [activeSessions, currentUser],
  );

  const preview = calculateGuestPreview(lookupSession, feeRules.guest.baseHour);
  const activeReview = lookupSession
    ? technicalIssues.find(
        (ticket) =>
          ticket.sessionId === lookupSession.sessionId &&
          ["pending review", "manual intervention required"].includes(ticket.reviewStatus),
      )
    : null;

  function handleLookup(nextSerial = serial) {
    const normalizedSerial = nextSerial.trim();
    const scanTime = new Date().toISOString();
    setScanResult({
      scannedSerial: normalizedSerial || "-",
      scanTime,
      validationResult: "Reading ticket scanner",
    });
    const session = normalizedSerial
      ? getGuestSessionBySerial(normalizedSerial)
      : activeGuestSession ?? null;

    if (!session) {
      setLookupSession(null);
      setStateLabel("Ticket not found");
      setScanResult((current) => ({
        ...current,
        validationResult: "Ticket not recognized",
      }));
      return;
    }

    setLookupSession(session);
    setSerial(session.ticketSerial ?? nextSerial);
    setStateLabel("Session found");
    setScanResult({
      scannedSerial: session.ticketSerial,
      scanTime,
      validationResult: "Active guest session recognized",
      userName: session.userName,
      lotName: parkingLotsById[session.lotId]?.name,
      spotLabel: session.spotLabel,
      checkInTime: session.entryTime,
    });
  }

  return (
    <div className="space-y-4">
      <PageHeader eyebrow="Guest Exit" title="Guest exit" />

      <div className="surface-card p-6">
        <div className="flex flex-wrap gap-3">
          {guestTickets[0] ? (
            <Button variant="secondary" onClick={() => handleLookup(guestTickets[0].serial)}>
              Scan printed ticket
            </Button>
          ) : null}
          {guestTickets[0] ? (
            <Button
              variant="secondary"
              onClick={() =>
                navigate("/guest-payment", {
                  state: {
                    ticketSerial: "",
                    vehiclePlate: guestTickets[0].vehiclePlate,
                    lostTicket: true,
                  },
                })
              }
            >
              Lost guest ticket
            </Button>
          ) : null}
        </div>
      </div>

      <div className="surface-card p-6">
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto]">
          <input
            value={serial}
            onChange={(event) => setSerial(event.target.value.toUpperCase())}
            placeholder="Ticket scanner input"
            className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-brand-400"
          />
          <Button onClick={() => handleLookup()}>Scan ticket</Button>
        </div>
        <p className="mt-4 text-sm font-medium text-slate-600">{stateLabel}</p>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.1fr)_minmax(20rem,0.9fr)]">
        <div className="surface-card p-6">
          <h2 className="text-xl font-semibold text-slate-900">Scanner result</h2>

          {scanResult ? (
            <div className="mt-5 space-y-4">
              <div className="grid gap-3 md:grid-cols-2">
                <div className="panel-muted p-4">
                  <p className="text-sm text-slate-500">Scanned serial</p>
                  <p className="mt-2 text-lg font-semibold text-slate-900">{scanResult.scannedSerial}</p>
                </div>
                <div className="panel-muted p-4">
                  <p className="text-sm text-slate-500">Scan time</p>
                  <p className="mt-2 text-lg font-semibold text-slate-900">{formatDateTime(scanResult.scanTime)}</p>
                </div>
                {lookupSession ? (
                  <>
                    <div className="panel-muted p-4">
                      <p className="text-sm text-slate-500">Guest</p>
                      <p className="mt-2 text-lg font-semibold text-slate-900">{scanResult.userName}</p>
                    </div>
                    <div className="panel-muted p-4">
                      <p className="text-sm text-slate-500">Vehicle plate</p>
                      <p className="mt-2 text-lg font-semibold text-slate-900">{lookupSession.vehiclePlate}</p>
                    </div>
                    <div className="panel-muted p-4">
                      <p className="text-sm text-slate-500">Lot / Spot</p>
                      <p className="mt-2 text-lg font-semibold text-slate-900">
                        {scanResult.lotName} / {scanResult.spotLabel}
                      </p>
                    </div>
                    <div className="panel-muted p-4">
                      <p className="text-sm text-slate-500">Check-in</p>
                      <p className="mt-2 text-lg font-semibold text-slate-900">{formatDateTime(scanResult.checkInTime)}</p>
                    </div>
                  </>
                ) : null}
                <div className="panel-muted p-4 md:col-span-2">
                  <p className="text-sm text-slate-500">Validation</p>
                  <p className="mt-2 text-lg font-semibold text-slate-900">{scanResult.validationResult}</p>
                </div>
              </div>

              {activeReview ? (
                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-700">
                  Review in progress: {activeReview.systemReason}
                </div>
              ) : null}

              <div className="flex flex-wrap gap-3">
                <Button
                  onClick={() =>
                    navigate("/guest-payment", {
                      state: {
                        ticketSerial: lookupSession.ticketSerial,
                        vehiclePlate: lookupSession.vehiclePlate,
                      },
                    })
                  }
                >
                  Proceed to payment
                </Button>
                <Button
                  variant="secondary"
                  onClick={() =>
                    navigate("/guest-payment", {
                      state: {
                        ticketSerial: "",
                        vehiclePlate: lookupSession.vehiclePlate,
                        lostTicket: true,
                      },
                    })
                  }
                >
                  Lost ticket
                </Button>
              </div>

              {lookupSession ? (
                <FeeBreakdownCard
                  className="border-none p-0 shadow-none"
                  data={{
                    checkInTime: lookupSession.entryTime,
                    checkOutTime: new Date().toISOString(),
                    duration: preview.duration,
                    formula: "Guest hourly",
                    baseFee: preview.amount,
                    extraFee: 0,
                    penaltyFee: 0,
                    finalTotal: preview.amount,
                  }}
                />
              ) : null}
            </div>
          ) : (
            <div className="mt-5 rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-4 py-10 text-center text-sm text-slate-500">
              Press Scan ticket to start exit.
            </div>
          )}
        </div>

        <div className="surface-card p-6">
          <h2 className="text-xl font-semibold text-slate-900">Ticket status</h2>
          <div className="mt-5 space-y-3">
            {guestTickets.length ? (
              guestTickets.slice(0, 6).map((ticket) => (
                <button
                  type="button"
                  key={ticket.id}
                  onClick={() => handleLookup(ticket.serial)}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-4 text-left transition hover:border-brand-200 hover:bg-brand-50/40"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="font-semibold text-slate-900">{ticket.serial}</p>
                    <StatusBadge status={ticket.status === "Active" ? "available" : "denied"}>
                      {ticket.status}
                    </StatusBadge>
                  </div>
                  <p className="mt-3 text-sm text-slate-500">
                    {ticket.vehiclePlate} / {formatDateTime(ticket.issuedAt)}
                  </p>
                </button>
              ))
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-4 py-10 text-center text-sm text-slate-500">
                No printed tickets.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
