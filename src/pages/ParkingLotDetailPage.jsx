import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Clock3, RefreshCcw, Radar, Wifi, X, XCircle } from "lucide-react";
import { Button } from "../components/Button";
import { LotSpotGrid } from "../components/LotSpotGrid";
import { PageHeader } from "../components/PageHeader";
import { RestrictedView } from "../components/RestrictedView";
import { StatusBadge } from "../components/StatusBadge";
import { useAppData } from "../context/AppStore";
import { useAuth } from "../context/AuthContext";
import { getSpotStatusLabel } from "../utils/parking";
import { canAccessLot } from "../utils/access";
import { formatDateTime } from "../utils/date";

const overrideStatusOptions = [
  { value: "available", label: "Available" },
  { value: "occupied", label: "Occupied" },
  { value: "pending", label: "Pending" },
  { value: "unavailable", label: "Unavailable" },
];

export function ParkingLotDetailPage() {
  const { lotId } = useParams();
  const { currentUser } = useAuth();
  const {
    activeReservation,
    cancelReservation,
    clearSensorFault,
    flagSensorFault,
    getSpotsForLot,
    lastUpdated,
    overrideSpotStatus,
    parkingLotsById,
    currentActiveSession,
    refreshLotSpots,
    reserveSpot,
  } = useAppData();
  const lot = parkingLotsById[lotId];
  const [selectedSpotId, setSelectedSpotId] = useState(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [flashMessage, setFlashMessage] = useState("Ready");
  const [overrideError, setOverrideError] = useState("");
  const [overrideState, setOverrideState] = useState({
    spotId: null,
    nextStatus: "",
    reason: "",
    step: "edit",
  });
  const isAdmin = currentUser?.role === "admin";

  if (!lot) {
    return (
      <RestrictedView
        title="Parking lot not found"
        description="This parking lot was not found."
      />
    );
  }

  if (!canAccessLot(currentUser, lot)) {
    return (
      <RestrictedView
        title="Access denied"
        description={`${lot.name} is restricted to ${lot.accessLabel}.`}
      />
    );
  }

  const spots = getSpotsForLot(lotId);
  const selectedSpot = spots.find((spot) => spot.id === selectedSpotId) ?? null;
  const overrideTarget = overrideState.spotId
    ? spots.find((spot) => spot.id === overrideState.spotId) ?? null
    : null;
  const canReserve = ["student", "staff"].includes(currentUser?.role);
  const selectedSpotReservedForCurrentUser =
    selectedSpot?.status === "reserved" && selectedSpot?.isCurrentUserReservation;
  const selectedSpotReservedForAnotherUser =
    selectedSpot?.status === "reserved" && selectedSpot?.isReservedForAnotherUser;
  const isCurrentUserLot = currentActiveSession?.lotId === lotId;

  const selectedSummary = (() => {
    if (!selectedSpot) {
      return null;
    }

    if (selectedSpot.status === "reserved") {
      return {
        description: selectedSpotReservedForCurrentUser
          ? `${selectedSpot.label} is reserved for your session.`
          : selectedSpot.reservedByUserName
            ? `${selectedSpot.label} is reserved for ${selectedSpot.reservedByUserName}.`
            : `${selectedSpot.label} is reserved.`,
      };
    }

    if (selectedSpot.status === "occupied") {
      return {
        description: selectedSpot.isCurrentUserVehicle
          ? `${selectedSpot.label} is your current parking spot.`
          : selectedSpot.occupant
          ? `${selectedSpot.label} is occupied by ${selectedSpot.occupant.name}.`
          : `${selectedSpot.label} is occupied.`,
      };
    }

    if (selectedSpot.status === "pending") {
      return {
        description: `${selectedSpot.label} is temporarily locked.`,
      };
    }

    if (selectedSpot.status === "unavailable") {
      return {
        description: `${selectedSpot.label} is blocked for normal parking.`,
      };
    }

    return {
      description: `${selectedSpot.label} is open for parking.`,
    };
  })();

  function closeOverrideModal() {
    setOverrideError("");
    setOverrideState({
      spotId: null,
      nextStatus: "",
      reason: "",
      step: "edit",
    });
  }

  function openOverrideModal(spot) {
    setSelectedSpotId(spot.id);
    setOverrideError("");
    setOverrideState({
      spotId: spot.id,
      nextStatus: "",
      reason: "",
      step: "edit",
    });
  }

  function handleReviewOverride() {
    if (!overrideTarget) {
      return;
    }

    if (!overrideState.nextStatus) {
      setOverrideError("Select a status.");
      return;
    }

    if (!overrideState.reason.trim()) {
      setOverrideError("Enter a reason.");
      return;
    }

    if (overrideTarget.status === overrideState.nextStatus) {
      setOverrideError("Select a different status.");
      return;
    }

    setOverrideError("");
    setOverrideState((current) => ({
      ...current,
      step: "confirm",
    }));
  }

  function handleApplyOverride() {
    if (!overrideTarget) {
      return;
    }

    const result = overrideSpotStatus({
      lotId,
      spotId: overrideTarget.id,
      newStatus: overrideState.nextStatus,
      reason: overrideState.reason,
    });

    if (!result.ok) {
      setOverrideError(
        result.type === "reason"
          ? "Enter a reason."
          : result.type === "same"
            ? "Select a different status."
            : "Override could not be applied.",
      );
      setOverrideState((current) => ({
        ...current,
        step: "edit",
      }));
      return;
    }

    setFlashMessage(`${overrideTarget.label} set to ${result.override.newStatusLabel}.`);
    closeOverrideModal();
  }

  const handleRefresh = async () => {
    setIsRefreshing(true);
    setFlashMessage("Refreshing");
    await new Promise((resolve) => setTimeout(resolve, 750));
    refreshLotSpots(lotId);
    setFlashMessage("Updated");
    setIsRefreshing(false);
  };

  const handleReserve = () => {
    if (!selectedSpot) {
      return;
    }

    const result = reserveSpot({ lotId, spot: selectedSpot });
    setFlashMessage(
      result.ok
        ? `Reservation confirmed for ${selectedSpot.label}.`
        : result.type === "blocked"
          ? result.reservation?.userName
            ? `${selectedSpot.label} is already reserved by ${result.reservation.userName}.`
            : `${selectedSpot.label} is not available.`
          : "Limit: 1 Active Reservation. Cancel the current reservation before selecting another spot.",
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Parking Lot Detail"
        title={lot.name}
        actions={
          <>
            <Link to="/map">
              <Button variant="secondary">Back to map</Button>
            </Link>
            <Button onClick={handleRefresh} disabled={isRefreshing}>
              <RefreshCcw className={`h-4 w-4 ${isRefreshing ? "animate-spin" : ""}`} />
              {isRefreshing ? "Refreshing..." : "Refresh"}
            </Button>
          </>
        }
      />

      <div className="surface-card p-6">
        <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="panel-muted min-w-0 p-4">
              <p className="text-sm text-slate-500">Access level</p>
              <p className="mt-2 break-words text-lg font-semibold text-slate-900">{lot.accessLabel}</p>
            </div>
            <div className="panel-muted min-w-0 p-4">
              <p className="text-sm text-slate-500">Live occupancy</p>
              <p className="mt-2 text-lg font-semibold text-slate-900">{lot.occupiedSlots}</p>
            </div>
            <div className="panel-muted min-w-0 p-4">
              <p className="text-sm text-slate-500">Total slots</p>
              <p className="mt-2 text-lg font-semibold text-slate-900">{lot.totalSlots}</p>
            </div>
            <div className="panel-muted min-w-0 p-4">
              <p className="text-sm text-slate-500">Available</p>
              <p className="mt-2 text-lg font-semibold text-emerald-700">{lot.availableSlots}</p>
            </div>
          </div>

          <div className="rounded-[28px] bg-brand-950 p-5 text-white">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs uppercase tracking-[0.24em] text-white/60">Status</p>
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <StatusBadge status={lot.status}>{lot.statusLabel}</StatusBadge>
                <StatusBadge status={lot.sensorSummary.status}>
                  {lot.sensorSummary.status}
                </StatusBadge>
                {isCurrentUserLot ? (
                  <StatusBadge status="parked">Your vehicle is here</StatusBadge>
                ) : null}
              </div>
            </div>
            <Radar className="h-6 w-6 text-sky-300" />
            </div>
            <p className="mt-4 text-sm text-white/70">{flashMessage}</p>
            {(lot.pendingSlots || lot.unavailableSlots || lot.overrideCount) ? (
              <div className="mt-4 flex flex-wrap gap-2">
                {lot.pendingSlots ? (
                  <StatusBadge status="pending">{lot.pendingSlots} Pending</StatusBadge>
                ) : null}
                {lot.unavailableSlots ? (
                  <StatusBadge status="unavailable">{lot.unavailableSlots} Unavailable</StatusBadge>
                ) : null}
                {lot.overrideCount ? (
                  <StatusBadge status="manual">{lot.overrideCount} Manual</StatusBadge>
                ) : null}
                {lot.conflictCount ? (
                  <StatusBadge status="pending">{lot.conflictCount} Review</StatusBadge>
                ) : null}
                {lot.sensorFaultCount ? (
                  <StatusBadge status="fault">{lot.sensorFaultCount} Fault</StatusBadge>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>

        {lot.override ? (
          <div className="mt-4 rounded-3xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-700">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="font-semibold">Lot override active</p>
              <p className="text-xs uppercase tracking-[0.18em] text-sky-600/80">
                {formatDateTime(lot.override.timestamp)}
              </p>
            </div>
            <p className="mt-2 leading-6">
              Status set to {lot.override.status} by {lot.override.adminName}
            </p>
            <p className="leading-6">Reason: {lot.override.reason}</p>
          </div>
        ) : null}
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.28fr)_minmax(20rem,0.72fr)]">
        <LotSpotGrid
          spots={spots}
          selectedSpotId={selectedSpotId}
          onSelectSpot={(spot) => setSelectedSpotId(spot.id)}
          isAdmin={isAdmin}
          onOpenOverride={openOverrideModal}
        />

        <div className="space-y-6">
          <div className="surface-card p-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-semibold text-slate-900">Sensor monitoring</h3>
              </div>
              <Wifi className="h-5 w-5 text-brand-800" />
            </div>

            <div className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
              <div className="panel-muted min-w-0 p-3">
                <p className="text-slate-400">Sensor status</p>
                <p className="mt-1 break-words font-semibold text-slate-900">{lot.sensorSummary.status}</p>
              </div>
              <div className="panel-muted min-w-0 p-3">
                <p className="text-slate-400">Active sensors</p>
                <p className="mt-1 font-semibold text-slate-900">
                  {lot.sensorSummary.activeCount}/{lot.sensorSummary.totalCount}
                </p>
              </div>
              <div className="panel-muted min-w-0 p-3">
                <p className="text-slate-400">Lot entrance</p>
                <p className="mt-1 font-semibold text-slate-900">{lot.entrance}</p>
              </div>
              <div className="panel-muted min-w-0 p-3">
                <p className="text-slate-400">Last sync</p>
                <p className="mt-1 break-words font-semibold text-slate-900">
                  {formatDateTime(lastUpdated[lotId] ?? lot.sensorSummary.lastUpdated)}
                </p>
              </div>
              <div className="panel-muted min-w-0 p-3">
                <p className="text-slate-400">Faulted spots</p>
                <p className="mt-1 font-semibold text-slate-900">{lot.sensorFaultCount}</p>
              </div>
              <div className="panel-muted min-w-0 p-3">
                <p className="text-slate-400">Review queue</p>
                <p className="mt-1 font-semibold text-slate-900">{lot.conflictCount}</p>
              </div>
            </div>
          </div>

          <div className="surface-card p-6">
            <div className="flex items-center gap-3">
              <Clock3 className="h-5 w-5 text-brand-800" />
              <div>
                <h3 className="text-lg font-semibold text-slate-900">Spot details</h3>
              </div>
            </div>

            {selectedSpot ? (
              <div className="mt-5 space-y-4">
                <div className="rounded-3xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs uppercase tracking-[0.2em] text-brand-700">Spot ID</p>
                      <h4 className="mt-1 break-words text-xl font-semibold text-slate-900">
                        {selectedSpot.label}
                      </h4>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={selectedSpot.isCurrentUserVehicle ? "parked" : selectedSpot.status}>
                        {selectedSpot.isCurrentUserVehicle ? "Your vehicle" : getSpotStatusLabel(selectedSpot.status)}
                      </StatusBadge>
                      {selectedSpot.override ? (
                        <StatusBadge status="manual">Manual</StatusBadge>
                      ) : null}
                    </div>
                  </div>
                  <p className="mt-3 text-sm text-slate-500">{selectedSummary?.description}</p>
                </div>

                {selectedSpot.occupant ? (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="panel-muted min-w-0 p-4">
                      <p className="text-sm text-slate-500">Occupant</p>
                      <p className="mt-2 break-words text-base font-semibold text-slate-900">
                        {selectedSpot.occupant.name}
                      </p>
                    </div>
                    <div className="panel-muted min-w-0 p-4">
                      <p className="text-sm text-slate-500">Role</p>
                      <p className="mt-2 text-base font-semibold capitalize text-slate-900">
                        {selectedSpot.occupant.role}
                      </p>
                    </div>
                    <div className="panel-muted min-w-0 p-4">
                      <p className="text-sm text-slate-500">Vehicle plate</p>
                      <p className="mt-2 break-words text-base font-semibold text-slate-900">
                        {selectedSpot.occupant.vehiclePlate || "-"}
                      </p>
                    </div>
                    <div className="panel-muted min-w-0 p-4">
                      <p className="text-sm text-slate-500">Check-in time</p>
                      <p className="mt-2 break-words text-base font-semibold text-slate-900">
                        {formatDateTime(selectedSpot.occupant.checkInTime)}
                      </p>
                    </div>
                    <div className="panel-muted min-w-0 p-4">
                      <p className="text-sm text-slate-500">Session ID</p>
                      <p className="mt-2 break-words text-base font-semibold text-slate-900">
                        {selectedSpot.occupant.sessionId}
                      </p>
                    </div>
                    <div className="panel-muted min-w-0 p-4">
                      <p className="text-sm text-slate-500">Occupancy source</p>
                      <p className="mt-2 break-words text-base font-semibold text-slate-900">
                        {selectedSpot.occupant.source}
                      </p>
                    </div>
                  </div>
                ) : null}

                {selectedSpot.override ? (
                  <div className="rounded-3xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-700">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="font-semibold">Manual override active</p>
                      <p className="text-xs uppercase tracking-[0.18em] text-sky-600/80">
                        {formatDateTime(selectedSpot.override.timestamp)}
                      </p>
                    </div>
                    <p className="mt-2 leading-6">
                      {selectedSpot.override.previousStatusLabel ?? getSpotStatusLabel(selectedSpot.override.previousStatus)} to {selectedSpot.override.newStatusLabel ?? getSpotStatusLabel(selectedSpot.override.status)}
                    </p>
                    <p className="leading-6">Reason: {selectedSpot.override.reason}</p>
                    <p className="leading-6">Updated by {selectedSpot.override.adminName}</p>
                  </div>
                ) : null}

                {selectedSpot.sensorFault ? (
                  <div className="rounded-3xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="font-semibold">Sensor fault</p>
                      <p className="text-xs uppercase tracking-[0.18em] text-rose-600/80">
                        {selectedSpot.sensorFault.status}
                      </p>
                    </div>
                    <p className="mt-2 leading-6">{selectedSpot.sensorFault.reason}</p>
                    <p className="leading-6">
                      {selectedSpot.sensorFault.flaggedBy} / {formatDateTime(selectedSpot.sensorFault.flaggedAt)}
                    </p>
                  </div>
                ) : null}

                {selectedSpot.reviewLock ? (
                  <div className="rounded-3xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-700">
                    Review required before automatic gate release.
                  </div>
                ) : null}

                {isAdmin ? (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Button className="w-full" variant="secondary" onClick={() => openOverrideModal(selectedSpot)}>
                      Override status
                    </Button>
                    {selectedSpot.sensorFault ? (
                      <Button
                        className="w-full"
                        variant="secondary"
                        onClick={() => {
                          clearSensorFault({ lotId, spotId: selectedSpot.id });
                          setFlashMessage(`${selectedSpot.label} sensor fault cleared.`);
                        }}
                      >
                        Clear sensor fault
                      </Button>
                    ) : (
                      <Button
                        className="w-full"
                        variant="secondary"
                        onClick={() => {
                          flagSensorFault({
                            lotId,
                            spotId: selectedSpot.id,
                            reason: "No signal detected on safety check",
                          });
                          setFlashMessage(`${selectedSpot.label} moved to sensor safety hold.`);
                        }}
                      >
                        Flag sensor fault
                      </Button>
                    )}
                  </div>
                ) : null}

                {canReserve && selectedSpot.status === "available" ? (
                  <>
                    <Button
                      className="w-full"
                      onClick={handleReserve}
                      disabled={
                        Boolean(activeReservation) && activeReservation.spotId !== selectedSpot.id
                      }
                    >
                      Reserve This Spot
                    </Button>
                    {activeReservation && activeReservation.spotId !== selectedSpot.id ? (
                      <p className="text-sm text-amber-700">
                        Limit: 1 active reservation.
                      </p>
                    ) : null}
                  </>
                ) : null}

                {selectedSpot.status === "occupied" ? (
                  <div
                    className={`rounded-2xl p-4 text-sm ${
                      selectedSpot.isCurrentUserVehicle
                        ? "border border-emerald-200 bg-emerald-50 text-emerald-700"
                        : "border border-rose-200 bg-rose-50 text-rose-700"
                    }`}
                  >
                    {selectedSpot.isCurrentUserVehicle
                      ? "Your vehicle is parked here."
                      : "This spot is occupied."}
                  </div>
                ) : null}

                {selectedSpot.status === "pending" ? (
                  <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-700">
                    This spot is temporarily held.
                  </div>
                ) : null}

                {selectedSpot.status === "unavailable" ? (
                  <div className="rounded-2xl border border-slate-300 bg-slate-100 p-4 text-sm text-slate-700">
                    This spot is unavailable.
                  </div>
                ) : null}

                {selectedSpotReservedForCurrentUser ? (
                  <>
                    <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-700">
                      Reserved by You - {activeReservation?.spotLabel} locked since{" "}
                      {formatDateTime(activeReservation?.reservedAt ?? activeReservation?.createdAt)}
                    </div>
                    <Button
                      variant="secondary"
                      className="w-full"
                      onClick={() => cancelReservation(selectedSpot.id)}
                    >
                      <XCircle className="h-4 w-4" />
                      Cancel reservation
                    </Button>
                  </>
                ) : null}

                {selectedSpotReservedForAnotherUser ? (
                  <div className="rounded-2xl border border-slate-300 bg-slate-100 p-4 text-sm text-slate-700">
                    Reserved for {selectedSpot.reservedByUserName}.
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="mt-5 rounded-3xl border border-dashed border-slate-300 bg-slate-50 px-5 py-10 text-center text-sm text-slate-500">
                Select a spot.
              </div>
            )}
          </div>
        </div>
      </div>

      {overrideTarget ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 px-4 py-8">
          <div className="surface-card w-full max-w-xl p-6">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-brand-700">
                  Spot override
                </p>
                <h2 className="mt-2 break-words text-2xl font-semibold text-slate-900">
                  {overrideTarget.label}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close override modal"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 transition hover:bg-slate-50 hover:text-slate-700"
                onClick={closeOverrideModal}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {overrideState.step === "edit" ? (
              <div className="mt-6 space-y-5">
                {overrideError ? (
                  <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
                    {overrideError}
                  </div>
                ) : null}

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
                    {overrideStatusOptions.map((option) => (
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
                    placeholder="Enter override reason"
                  />
                </label>

                <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
                  Current status: <span className="font-semibold text-slate-900">{getSpotStatusLabel(overrideTarget.status)}</span>
                </div>

                <div className="flex flex-wrap justify-end gap-3">
                  <Button variant="secondary" onClick={closeOverrideModal}>
                    Cancel
                  </Button>
                  <Button onClick={handleReviewOverride}>Review change</Button>
                </div>
              </div>
            ) : (
              <div className="mt-6 space-y-5">
                {overrideError ? (
                  <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
                    {overrideError}
                  </div>
                ) : null}

                <div className="rounded-3xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
                  <p>
                    Spot: <span className="font-semibold text-slate-900">{overrideTarget.label}</span>
                  </p>
                  <p className="mt-2">
                    Current status: <span className="font-semibold text-slate-900">{getSpotStatusLabel(overrideTarget.status)}</span>
                  </p>
                  <p className="mt-2">
                    New status: <span className="font-semibold text-slate-900">{getSpotStatusLabel(overrideState.nextStatus)}</span>
                  </p>
                  <p className="mt-2 break-words">
                    Reason: <span className="font-semibold text-slate-900">{overrideState.reason}</span>
                  </p>
                </div>

                <div className="flex flex-wrap justify-end gap-3">
                  <Button
                    variant="secondary"
                    onClick={() =>
                      setOverrideState((current) => ({
                        ...current,
                        step: "edit",
                      }))
                    }
                  >
                    Back
                  </Button>
                  <Button onClick={handleApplyOverride}>Apply override</Button>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

