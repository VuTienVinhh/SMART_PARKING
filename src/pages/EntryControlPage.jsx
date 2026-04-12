import { useEffect, useMemo, useState } from "react";
import { BarrierIndicator } from "../components/BarrierIndicator";
import { Button } from "../components/Button";
import { OperationTimeline } from "../components/OperationTimeline";
import { PageHeader } from "../components/PageHeader";
import { StatusBadge } from "../components/StatusBadge";
import { useAppData } from "../context/AppStore";
import { useAuth } from "../context/AuthContext";
import { formatDateTime } from "../utils/date";

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getReservationStatusLabel(status) {
  const labels = {
    active: "Active",
    expired: "Expired",
    conflicted: "Conflicted",
    cancelled: "Cancelled",
    consumed: "Consumed",
  };

  return labels[status] ?? status;
}

export function EntryControlPage() {
  const {
    barrierStates,
    getReservationByUserId,
    getSpotsForLot,
    memberCards,
    memberCheckIn,
    parkingLots,
    parkingLotsById,
    setBarrierStatus,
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
  const [lotId, setLotId] = useState("p1");
  const [gateId, setGateId] = useState("entry-main");
  const [spotId, setSpotId] = useState("");
  const [stateLabel, setStateLabel] = useState("Idle");
  const [timeline, setTimeline] = useState([]);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [scanResult, setScanResult] = useState(null);
  const selectedCard = visibleCards.find((card) => card.cardId === cardId) ?? null;
  const selectedReservation = selectedCard
    ? getReservationByUserId(selectedCard.userId)
    : null;
  const hasActiveReservation = selectedReservation?.effectiveStatus === "active";

  const selectedLot = parkingLotsById[lotId];
  const barrierStatus = barrierStates[gateId]?.status ?? "closed";
  const availableSpots = getSpotsForLot(lotId).filter((spot) => spot.status === "available");

  useEffect(() => {
    if (hasActiveReservation) {
      setLotId(selectedReservation.lotId);
      setSpotId(selectedReservation.spotId);
      return;
    }

    setSpotId("");
  }, [hasActiveReservation, selectedReservation?.lotId, selectedReservation?.spotId]);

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

  async function runCheckIn(mode = "normal", overrides = {}) {
    const nextCardId = overrides.cardId ?? cardId;
    const nextLotId = overrides.lotId ?? lotId;
    const nextGateId = overrides.gateId ?? gateId;
    const nextSpotId = overrides.spotId ?? spotId;
    const nextLot = parkingLotsById[nextLotId];
    const nextCard = visibleCards.find((card) => card.cardId === nextCardId) ?? null;

    setBusy(true);
    setResult(null);
    setTimeline([]);
    setCardId(nextCardId);
    setLotId(nextLotId);
    setGateId(nextGateId);
    setSpotId(nextSpotId);
    setBarrierStatus(nextGateId, "closed");
    setStateLabel("Scanning card");
    setScanResult({
      scannedCardId: nextCardId,
      userName: nextCard?.name ?? "Unknown card",
      role: nextCard?.role ?? "Unknown",
      allowedLots: nextCard?.allowedLots ?? [],
      selectedLotId: nextLotId,
      selectedSpotId: nextSpotId || null,
      scanTime: new Date().toISOString(),
      validationResult: "Reading scanner input",
    });
    appendLog("Card received", nextCardId || "No card selected");
    await wait(450);

    if (mode === "invalid") {
      setStateLabel("Invalid card");
      setScanResult((current) => ({
        ...current,
        validationResult: "Card not recognized",
      }));
      appendLog("Access denied", "Card not recognized");
      setBusy(false);
      return;
    }

    if (mode === "full") {
      setStateLabel("Parking full");
      setScanResult((current) => ({
        ...current,
        validationResult: "No space available in selected lot",
      }));
      appendLog("Entry blocked", `${nextLot?.name ?? "Selected lot"} is full`);
      setBusy(false);
      return;
    }

    const result = memberCheckIn({
      cardId: nextCardId,
      lotId: nextLotId,
      gateId: nextGateId,
      spotId: nextSpotId || undefined,
    });

    if (!result.ok) {
      setStateLabel(
        result.type === "full"
          ? "Parking full"
          : result.type === "invalid_card"
            ? "Invalid card"
            : result.type === "reservation_lot_mismatch"
              ? "Reservation mismatch"
              : result.type === "reservation_conflict"
                ? "Reservation blocked"
                : result.type === "reserved_for_other"
                  ? "Reserved for another user"
                  : "Access denied",
      );
      setScanResult((current) => ({
        ...current,
        validationResult:
          result.type === "already_checked_in"
            ? "Active session already exists"
            : result.type === "reservation_lot_mismatch"
              ? "Reserved spot is in another lot"
              : result.type === "reservation_conflict"
                ? result.message ?? "Reserved spot is not available"
                : result.type === "reserved_for_other"
                  ? "Spot is reserved for another member"
                  : result.type === "full"
                    ? "No spaces available"
                    : "Validation failed",
      }));
      appendLog(
        "Entry blocked",
        result.type === "already_checked_in"
          ? "Active session already exists"
          : result.type === "reservation_lot_mismatch"
            ? "Reserved spot is in another lot"
            : result.type === "reservation_conflict"
              ? result.message ?? "Reserved spot is not available"
              : result.type === "reserved_for_other"
                ? "Spot is reserved for another member"
                : result.type === "full"
                  ? "No spaces available"
                  : "Validation failed",
      );
      setBusy(false);
      return;
    }

    appendLog(
      "Session created",
      `${result.session.sessionId} / ${result.spot.label}${result.usedReservation ? " / Reserved spot" : ""}`,
    );
    setScanResult((current) => ({
      ...current,
      userName: result.session.userName,
      role: result.session.role,
      allowedLots: nextCard?.allowedLots ?? [],
      selectedLotId: result.session.lotId,
      selectedSpotId: result.spot.id,
      validationResult: result.usedReservation ? "Reserved spot confirmed" : "Spot assigned",
      sessionId: result.session.sessionId,
    }));
    setStateLabel("Access granted");
    await wait(250);
    setBarrierStatus(nextGateId, "opening");
    appendLog("Barrier opening", nextGateId);
    await wait(350);
    setBarrierStatus(nextGateId, "open");
    appendLog(
      "Barrier open",
      `${nextLot.name} / ${result.session.userName}${result.usedReservation ? " / Reservation bound" : ""}`,
    );
    setStateLabel("Barrier open");
    setResult(result);
    setBusy(false);
  }

  const scenarioButtons = useMemo(
    () => [
      {
        label: "Valid student card",
        onClick: () =>
          runCheckIn("normal", {
            cardId: visibleCards[0]?.cardId ?? "",
            lotId: "p1",
          }),
      },
      {
        label: "Invalid card",
        onClick: () => runCheckIn("invalid", { cardId: "CARD-UNKNOWN", lotId: "p1" }),
      },
      {
        label: "Parking full",
        onClick: () =>
          runCheckIn("full", {
            cardId:
              visibleCards.find((card) => card.role === "staff")?.cardId ??
              visibleCards[0]?.cardId ??
              "",
            lotId: currentUser?.role === "student" ? "p1" : "p2",
          }),
      },
    ],
    [currentUser, visibleCards],
  );

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Entry Control" title="Entry control" />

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
                <option value="CARD-UNKNOWN">CARD-UNKNOWN - Invalid</option>
              </select>
            </label>

            <label className="block space-y-2">
              <span className="text-sm font-medium text-slate-700">Parking lot</span>
              <select
                value={lotId}
                onChange={(event) => setLotId(event.target.value)}
                disabled={hasActiveReservation}
                className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-brand-400"
              >
                {parkingLots
                  .filter((lot) => currentUser?.role === "admin" || lot.allowedRoles.includes(currentUser?.role))
                  .map((lot) => (
                  <option key={lot.id} value={lot.id}>
                    {lot.name}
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
                <option value="entry-main">Entry gate</option>
              </select>
            </label>

            <label className="block space-y-2">
              <span className="text-sm font-medium text-slate-700">Spot</span>
              <select
                value={spotId}
                onChange={(event) => setSpotId(event.target.value)}
                disabled={hasActiveReservation}
                className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-brand-400"
              >
                <option value="">Auto assign</option>
                {availableSpots.slice(0, 24).map((spot) => (
                  <option key={spot.id} value={spot.id}>
                    {spot.label}
                  </option>
                ))}
              </select>
            </label>

            <div className="panel-muted min-w-0 p-4">
              <p className="text-sm text-slate-500">Available slots</p>
              <p className="mt-2 text-lg font-semibold text-emerald-700">{selectedLot?.availableSlots ?? 0}</p>
            </div>
          </div>

          {scanResult ? (
            <div className="mt-5 rounded-3xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm font-semibold text-slate-900">Scanner result</p>
                <StatusBadge status={result ? "available" : busy ? "pending" : "limited"}>
                  {stateLabel}
                </StatusBadge>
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
                  <p className="text-xs uppercase tracking-[0.16em] text-slate-400">Allowed lots</p>
                  <p className="mt-1 break-words text-sm font-semibold text-slate-900">
                    {scanResult.allowedLots?.length
                      ? scanResult.allowedLots.map((id) => parkingLotsById[id]?.name).join(", ")
                      : "-"}
                  </p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-[0.16em] text-slate-400">Selected lot</p>
                  <p className="mt-1 break-words text-sm font-semibold text-slate-900">
                    {parkingLotsById[scanResult.selectedLotId]?.name ?? "-"}
                  </p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-[0.16em] text-slate-400">Selected spot</p>
                  <p className="mt-1 break-words text-sm font-semibold text-slate-900">
                    {scanResult.selectedSpotId
                      ? getSpotsForLot(scanResult.selectedLotId ?? lotId).find((spot) => spot.id === scanResult.selectedSpotId)?.label ?? scanResult.selectedSpotId
                      : "Auto assign"}
                  </p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-[0.16em] text-slate-400">Scan time</p>
                  <p className="mt-1 text-sm font-semibold text-slate-900">{formatDateTime(scanResult.scanTime)}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-[0.16em] text-slate-400">Validation</p>
                  <p className="mt-1 break-words text-sm font-semibold text-slate-900">{scanResult.validationResult}</p>
                </div>
              </div>
            </div>
          ) : null}

          {selectedReservation ? (
            <div className="mt-5 rounded-3xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900">Reservation</p>
                  <p className="mt-1 break-words text-sm text-slate-500">
                    {selectedReservation.lotName} / {selectedReservation.spotLabel}
                  </p>
                </div>
                <StatusBadge
                  status={
                    selectedReservation.effectiveStatus === "active"
                      ? "reserved"
                      : selectedReservation.effectiveStatus === "conflicted"
                        ? "pending"
                        : "denied"
                  }
                >
                  {getReservationStatusLabel(selectedReservation.effectiveStatus)}
                </StatusBadge>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div>
                  <p className="text-xs uppercase tracking-[0.16em] text-slate-400">Reserved at</p>
                  <p className="mt-1 text-sm font-semibold text-slate-900">
                    {formatDateTime(selectedReservation.reservedAt)}
                  </p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-[0.16em] text-slate-400">Expires</p>
                  <p className="mt-1 text-sm font-semibold text-slate-900">
                    {selectedReservation.expiresAt ? formatDateTime(selectedReservation.expiresAt) : "-"}
                  </p>
                </div>
              </div>
              {selectedReservation.effectiveStatus === "active" ? (
                <p className="mt-3 text-sm text-brand-700">
                  Entry will use the reserved spot automatically.
                </p>
              ) : selectedReservation.effectiveStatus === "expired" ? (
                <p className="mt-3 text-sm text-slate-600">
                  Reservation expired. Standard entry rules apply.
                </p>
              ) : selectedReservation.invalidReason ? (
                <p className="mt-3 text-sm text-amber-700">{selectedReservation.invalidReason}</p>
              ) : null}
            </div>
          ) : null}

          <div className="mt-6 grid gap-4 md:grid-cols-[minmax(0,1fr)_18rem]">
            <div className="rounded-3xl border border-slate-200 bg-slate-50 p-5">
              <p className="text-sm font-medium text-slate-500">Status</p>
              <p className="mt-2 text-2xl font-semibold text-slate-900">{stateLabel}</p>
              {result?.session ? (
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div>
                    <p className="text-xs uppercase tracking-[0.16em] text-slate-400">Session</p>
                    <p className="mt-1 break-words text-sm font-semibold text-slate-900">{result.session.sessionId}</p>
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-[0.16em] text-slate-400">Assigned spot</p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">{result.spot.label}</p>
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-[0.16em] text-slate-400">Entry type</p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">
                      {result.usedReservation ? "Reserved spot" : "Standard entry"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-[0.16em] text-slate-400">Member</p>
                    <p className="mt-1 break-words text-sm font-semibold text-slate-900">{result.session.userName}</p>
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-[0.16em] text-slate-400">Entry time</p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">{formatDateTime(result.session.entryTime)}</p>
                  </div>
                </div>
              ) : null}
            </div>

            <BarrierIndicator label="Entry barrier" status={barrierStatus} />
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <Button onClick={() => runCheckIn("normal")} disabled={busy}>
              Scan card
            </Button>
            <Button variant="secondary" onClick={() => setBarrierStatus(gateId, "closed")} disabled={busy}>
              Reset barrier
            </Button>
          </div>
        </div>

        <OperationTimeline items={timeline} />
      </div>
    </div>
  );
}
