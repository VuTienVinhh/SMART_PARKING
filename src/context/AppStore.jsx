import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { parkingLots } from "../data/mockData";
import {
  createInitialAppState,
  feeRules,
  mockUsersByRole,
} from "../data/appSeed";
import {
  diffMinutes,
  formatDurationFromMinutes,
} from "../utils/date";
import { readStorage, writeStorage } from "../utils/storage";
import { useAuth } from "./AuthContext";

const AppStoreContext = createContext(null);

const STORE_KEY = "iot-spms-app-state-v3";
const SYNC_CHANNEL = "iot-spms-cross-tab-sync";
const RESERVATION_WINDOW_MINUTES = 60;

function cloneState(value) {
  return JSON.parse(JSON.stringify(value));
}

function normalizeState(rawState) {
  const baseState = rawState ? cloneState(rawState) : createInitialAppState();
  const legacyReservation = baseState.activeReservation ?? null;
  const nextReservations = Array.isArray(baseState.reservations)
    ? baseState.reservations
    : legacyReservation
      ? [legacyReservation]
      : [];

  delete baseState.activeReservation;

  return {
    ...createInitialAppState(),
    ...baseState,
    reservations: nextReservations,
  };
}

function createId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function getRoleLabel(role) {
  const labels = {
    student: "Student",
    staff: "Staff",
    guest: "Guest",
    admin: "Admin",
    system: "System",
    available: "Available",
    limited: "Limited",
    full: "Full",
    pending: "Pending",
    unavailable: "Unavailable",
    occupied: "Occupied",
  };

  return labels[role] ?? role;
}

function canUseLotId(role, lotId) {
  if (role === "admin") {
    return true;
  }

  if (role === "staff") {
    return ["p1", "p2", "p3"].includes(lotId);
  }

  if (role === "student") {
    return ["p1", "p3"].includes(lotId);
  }

  return false;
}

function buildFeeBreakdown({
  role,
  entryTime,
  exitTime,
  lostTicket = false,
  manualAmount,
  technicalAdjustment = 0,
}) {
  const durationMinutes = diffMinutes(entryTime, exitTime);
  const duration = formatDurationFromMinutes(durationMinutes);
  const blocks = Math.max(1, Math.ceil(durationMinutes / 60));
  const lineItems = [];
  let baseFee = 0;
  let extraFee = 0;
  let penaltyFee = 0;
  let adjustmentFee = 0;
  let formula = "";

  if (Number.isFinite(Number(manualAmount)) && Number(manualAmount) > 0) {
    extraFee += Number(manualAmount);
    formula = "Manual settlement";
    lineItems.push({
      category: "extra",
      label: "Manual handling charge",
      amount: Number(manualAmount),
    });
  } else if (role === "guest") {
    baseFee = blocks * feeRules.guest.baseHour;
    formula = "Guest hourly";
    lineItems.push({
      category: "base",
      label: `Guest parking (${blocks} hour block${blocks > 1 ? "s" : ""})`,
      amount: baseFee,
    });
  } else if (role === "staff") {
    baseFee = blocks * feeRules.staff.baseHour;
    formula = "Staff hourly";
    lineItems.push({
      category: "base",
      label: `Staff parking (${blocks} hour block${blocks > 1 ? "s" : ""})`,
      amount: baseFee,
    });
  } else if (role === "admin") {
    formula = "Admin internal";
    lineItems.push({
      category: "base",
      label: "Internal operator parking",
      amount: 0,
    });
  } else {
    baseFee = blocks * feeRules.student.baseHour;
    formula = "Student hourly";
    lineItems.push({
      category: "base",
      label: `Student parking (${blocks} hour block${blocks > 1 ? "s" : ""})`,
      amount: baseFee,
    });
  }

  if (durationMinutes > 12 * 60) {
    penaltyFee += feeRules.overtimePenalty;
    lineItems.push({
      category: "penalty",
      label: "Overtime penalty",
      amount: feeRules.overtimePenalty,
    });
  }

  if (lostTicket) {
    penaltyFee += feeRules.lostTicketPenalty;
    lineItems.push({
      category: "penalty",
      label: "Lost ticket penalty",
      amount: feeRules.lostTicketPenalty,
    });
  }

  if (technicalAdjustment) {
    adjustmentFee += technicalAdjustment;
    lineItems.push({
      category: technicalAdjustment >= 0 ? "extra" : "adjustment",
      label: "Technical adjustment",
      amount: technicalAdjustment,
    });
  }

  const total = lineItems.reduce((sum, item) => sum + item.amount, 0);
  const paymentStatus =
    role === "guest" ? "Awaiting payment" : role === "admin" ? "Internal" : "Pending";

  return {
    durationMinutes,
    duration,
    lineItems,
    baseFee,
    extraFee,
    penaltyFee,
    adjustmentFee,
    total,
    formula,
    paymentStatus,
  };
}

function getSpotIndexFromId(spotId) {
  const raw = Number(spotId?.split("-").pop());
  return Number.isFinite(raw) ? raw - 1 : -1;
}

function findSpot(state, lotId, spotId) {
  return state.spotsByLot[lotId]?.find((spot) => spot.id === spotId) ?? null;
}

function getReservationSortValue(reservation) {
  return new Date(
    reservation?.createdAt ??
      reservation?.reservedAt ??
      reservation?.timestamp ??
      0,
  ).getTime();
}

function getReservationStatus(reservation, now = new Date().toISOString()) {
  if (!reservation) {
    return null;
  }

  if (reservation.status && reservation.status !== "active") {
    return reservation.status;
  }

  const expiresAt = reservation.expiresAt ?? reservation.expirationAt ?? null;

  if (expiresAt && new Date(expiresAt).getTime() < new Date(now).getTime()) {
    return "expired";
  }

  return "active";
}

function decorateReservation(reservation, now = new Date().toISOString()) {
  if (!reservation) {
    return null;
  }

  return {
    ...reservation,
    createdAt: reservation.createdAt ?? reservation.reservedAt ?? now,
    reservedAt: reservation.reservedAt ?? reservation.createdAt ?? now,
    expirationAt: reservation.expirationAt ?? reservation.expiresAt ?? null,
    expiresAt: reservation.expiresAt ?? reservation.expirationAt ?? null,
    effectiveStatus: getReservationStatus(reservation, now),
  };
}

function getEffectiveReservationStatus(state, reservation, now = new Date().toISOString()) {
  const baseStatus = getReservationStatus(reservation, now);

  if (baseStatus !== "active") {
    return baseStatus;
  }

  const sameSpotReservations = getReservations(state)
    .filter((item) => item.spotId === reservation.spotId)
    .sort(compareReservations);

  const winner = sameSpotReservations.find(
    (item) => getReservationStatus(item, now) === "active",
  );

  return winner && winner.id !== reservation.id ? "conflicted" : "active";
}

function decorateReservationWithState(state, reservation, now = new Date().toISOString()) {
  const decorated = decorateReservation(reservation, now);

  if (!decorated) {
    return null;
  }

  const effectiveStatus = getEffectiveReservationStatus(state, reservation, now);

  return {
    ...decorated,
    effectiveStatus,
    invalidReason:
      effectiveStatus === "conflicted" && !decorated.invalidReason
        ? "Spot already reserved by another user."
        : decorated.invalidReason,
  };
}

function compareReservations(left, right) {
  const timeDelta = getReservationSortValue(left) - getReservationSortValue(right);

  if (timeDelta !== 0) {
    return timeDelta;
  }

  return String(left?.id ?? left?.userId ?? "").localeCompare(
    String(right?.id ?? right?.userId ?? ""),
  );
}

function getReservations(state) {
  return Array.isArray(state?.reservations)
    ? state.reservations
    : state?.activeReservation
      ? [state.activeReservation]
      : [];
}

function getReservationsForSpot(state, spotId, now = new Date().toISOString()) {
  return getReservations(state)
    .filter((reservation) => reservation.spotId === spotId)
    .map((reservation) => decorateReservationWithState(state, reservation, now))
    .sort(compareReservations);
}

function getWinningReservationForSpot(state, spotId, now = new Date().toISOString()) {
  return (
    getReservationsForSpot(state, spotId, now).find(
      (reservation) => reservation.effectiveStatus === "active",
    ) ?? null
  );
}

function getReservationForUser(state, userId, now = new Date().toISOString()) {
  return (
    getReservations(state)
      .filter((reservation) => reservation.userId === userId)
      .map((reservation) => decorateReservationWithState(state, reservation, now))
      .sort((left, right) => compareReservations(right, left))[0] ?? null
  );
}

function createReservationIssueTicket({
  reservation,
  card,
  spot,
  lotName,
  gateId,
  reason,
  timestamp,
}) {
  return {
    id: createId("TECH"),
    category: "Gate control mismatch",
    userName: card.name,
    userId: card.userId,
    role: card.role,
    lotId: reservation?.lotId ?? spot?.lotId ?? "",
    lotName,
    spotId: reservation?.spotId ?? spot?.id ?? "",
    spotLabel: reservation?.spotLabel ?? spot?.label ?? "",
    vehiclePlate: card.vehiclePlate,
    checkInTime: reservation?.reservedAt ?? "",
    attemptedCheckOutTime: timestamp,
    currentSessionData: "Reserved entry blocked before session creation",
    currentSpotData: spot
      ? `${spot.status}${spot.sensorFault ? " / Sensor Fault" : ""}${spot.override ? " / Override" : ""}`
      : "Reserved spot unavailable",
    systemReason: reason,
    operatorReason: "",
    reviewStatus: "pending review",
    finalGateResult: "Held",
    reviewer: "",
    reviewTime: "",
    sessionId: null,
    gateId,
  };
}

function getComputedSpotStatus(spot, reservation) {
  if (
    reservation &&
    reservation.spotId === spot.id &&
    spot.status === "available"
  ) {
    return "reserved";
  }

  return spot.status;
}

function summarizeLot(lot, spots, reservationMap, lotOverride, currentActiveSession) {
  const counts = {
    available: 0,
    occupied: 0,
    pending: 0,
    reserved: 0,
    unavailable: 0,
    conflicts: 0,
    faults: 0,
    overrides: 0,
  };

  spots.forEach((spot) => {
    const status = getComputedSpotStatus(spot, reservationMap[spot.id] ?? null);
    counts[status] = (counts[status] ?? 0) + 1;
    counts.conflicts += spot.reviewLock ? 1 : 0;
    counts.faults += spot.sensorFault ? 1 : 0;
    counts.overrides += spot.override ? 1 : 0;
  });

  const availableSlots = counts.available;
  const occupiedSlots = counts.occupied;
  let status = availableSlots <= 0 ? "full" : availableSlots <= Math.max(2, Math.ceil(lot.totalSlots * 0.1)) ? "limited" : "available";
  let statusLabel = status === "full" ? "Full" : status === "limited" ? "Limited" : "Available";

  if (lotOverride?.status) {
    status = lotOverride.status;
    statusLabel = getRoleLabel(lotOverride.status);
  }

  return {
    ...lot,
    availableSlots,
    occupiedSlots,
    pendingSlots: counts.pending,
    reservedSlots: counts.reserved,
    unavailableSlots: counts.unavailable,
    overrideCount: counts.overrides,
    conflictCount: counts.conflicts,
    sensorFaultCount: counts.faults,
    status,
    statusLabel,
    override: lotOverride ?? null,
    isCurrentUserLot: currentActiveSession?.lotId === lot.id,
    currentUserSpotId: currentActiveSession?.lotId === lot.id ? currentActiveSession.spotId : null,
    hasReservations: counts.reserved > 0,
  };
}

function summarizeSystem(parkingLotList) {
  return parkingLotList.reduce(
    (summary, lot) => ({
      occupied: summary.occupied + lot.occupiedSlots,
      available: summary.available + lot.availableSlots,
      total: summary.total + lot.totalSlots,
    }),
    { occupied: 0, available: 0, total: 0 },
  );
}

function createSafetyHoldOccupant(spot, timestamp) {
  return {
    name: "Sensor safety hold",
    userId: "system-sensor-hold",
    role: "system",
    vehiclePlate: "-",
    checkInTime: timestamp,
    sessionId: `FAULT-${spot.label}`,
    source: "sensor fault hold",
    ticketSerial: null,
    fixed: true,
  };
}

function createReviewTicket({
  session,
  spot,
  category,
  systemReason,
  operatorReason = "",
  reviewStatus,
  reviewer = "",
  reviewTime = "",
  finalGateResult = "Held",
  attemptedCheckOutTime,
  gateId,
}) {
  return {
    id: createId("TECH"),
    category,
    userName: session?.userName ?? "Unknown user",
    userId: session?.userId ?? session?.ticketSerial ?? "unknown",
    role: session?.role ?? "unknown",
    lotId: session?.lotId ?? spot?.lotId ?? "",
    lotName: parkingLots.find((lot) => lot.id === (session?.lotId ?? spot?.lotId))?.name ?? "",
    spotId: spot?.id ?? session?.spotId ?? "",
    spotLabel: spot?.label ?? session?.spotLabel ?? "",
    vehiclePlate: session?.vehiclePlate ?? spot?.occupant?.vehiclePlate ?? "",
    checkInTime: session?.entryTime ?? spot?.occupant?.checkInTime ?? "",
    attemptedCheckOutTime,
    currentSessionData: session ? `${session.sessionId} / ${session.status}` : "No active session",
    currentSpotData: spot ? `${spot.status}${spot.sensorFault ? " / Sensor Fault" : ""}${spot.override ? " / Override" : ""}` : "Spot unavailable",
    systemReason,
    operatorReason,
    reviewStatus,
    finalGateResult,
    reviewer,
    reviewTime,
    sessionId: session?.sessionId ?? null,
    gateId,
  };
}

export function AppDataProvider({ children }) {
  const { currentUser } = useAuth();
  const [state, setState] = useState(() =>
    normalizeState(readStorage(STORE_KEY, createInitialAppState())),
  );
  const channelRef = useRef(null);
  const skipInitialSync = useRef(true);

  useEffect(() => {
    if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") {
      return undefined;
    }

    const channel = new BroadcastChannel(SYNC_CHANNEL);
    channelRef.current = channel;
    channel.onmessage = (event) => {
      if (event.data?.type === "replace-state") {
        setState(event.data.payload);
      }
    };

    return () => {
      channel.close();
      channelRef.current = null;
    };
  }, []);

  useEffect(() => {
    function handleStorage(event) {
      if (event.key !== STORE_KEY) {
        return;
      }

      setState(normalizeState(readStorage(STORE_KEY, createInitialAppState())));
    }

    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  useEffect(() => {
    writeStorage(STORE_KEY, state);

    if (skipInitialSync.current) {
      skipInitialSync.current = false;
      return;
    }

    channelRef.current?.postMessage({
      type: "replace-state",
      payload: state,
    });
  }, [state]);

  function mutateState(mutator) {
    let resultPayload = null;

    setState((current) => {
      const next = normalizeState(readStorage(STORE_KEY, current));
      resultPayload = mutator(next) ?? null;
      return next;
    });

    return resultPayload;
  }

  const currentReservation = useMemo(
    () => (currentUser ? getReservationForUser(state, currentUser.id) : null),
    [currentUser, state],
  );

  const activeReservation =
    currentReservation?.effectiveStatus === "active"
      ? currentReservation
      : null;

  const activeReservations = useMemo(
    () =>
      getReservations(state)
        .map((reservation) => decorateReservationWithState(state, reservation))
        .filter((reservation) => reservation.effectiveStatus === "active")
        .sort(compareReservations),
    [state],
  );

  const reservationsBySpotId = useMemo(
    () =>
      Object.fromEntries(
        activeReservations.map((reservation) => [reservation.spotId, reservation]),
      ),
    [activeReservations],
  );

  const currentActiveSession = useMemo(
    () =>
      currentUser
        ? state.activeSessions.find(
            (session) =>
              session.userId === currentUser.id &&
              session.status === "In parking lot",
          ) ?? null
        : null,
    [currentUser, state.activeSessions],
  );

  const parkingLotsById = useMemo(() => {
    const lots = parkingLots.map((lot) =>
      summarizeLot(
        lot,
        state.spotsByLot[lot.id] ?? [],
        reservationsBySpotId,
        state.lotOverrides[lot.id],
        currentActiveSession,
      ),
    );

    return Object.fromEntries(lots.map((lot) => [lot.id, lot]));
  }, [currentActiveSession, reservationsBySpotId, state.lotOverrides, state.spotsByLot]);

  const parkingLotList = useMemo(
    () => parkingLots.map((lot) => parkingLotsById[lot.id]),
    [parkingLotsById],
  );

  const totalSystemStats = useMemo(
    () => summarizeSystem(parkingLotList),
    [parkingLotList],
  );

  const memberCards = useMemo(
    () =>
      [...mockUsersByRole.student, ...mockUsersByRole.staff, ...mockUsersByRole.admin]
        .filter((user) => user.cardId)
        .map((user) => ({
          id: `card-${user.id}`,
          cardId: user.cardId,
          userId: user.id,
          name: user.name,
          role: user.role,
          vehiclePlate: user.vehiclePlate,
          allowedLots: user.allowedLots,
          status: "Active",
        })),
    [],
  );

  const memberCardsById = useMemo(
    () => Object.fromEntries(memberCards.map((card) => [card.cardId, card])),
    [memberCards],
  );

  const sensorIssues = useMemo(
    () =>
      Object.values(state.spotsByLot)
        .flat()
        .filter((spot) => spot.sensorFault)
        .map((spot) => ({
          id: `sensor-${spot.id}`,
          lotId: spot.lotId,
          lotName: parkingLotsById[spot.lotId]?.name ?? spot.lotId,
          spotId: spot.id,
          spotLabel: spot.label,
          status: spot.sensorFault.status,
          reason: spot.sensorFault.reason,
          flaggedAt: spot.sensorFault.flaggedAt,
          flaggedBy: spot.sensorFault.flaggedBy,
          occupant: spot.occupant,
        })),
    [parkingLotsById, state.spotsByLot],
  );

  const currentGuest = currentUser?.role === "guest" ? currentUser : null;

  const value = useMemo(
    () => ({
      activeReservation,
      reservations: activeReservations,
      activeSessions: state.activeSessions,
      auditLogs: state.auditLogs,
      barrierStates: state.barrierStates,
      feeRules,
      gateExceptions: state.gateExceptions,
      guestPayments: state.guestPayments,
      guestTickets: state.guestTickets,
      historyRecords: state.historyRecords,
      lastUpdated: state.lastUpdated,
      lotOverrides: state.lotOverrides,
      memberCards,
      notifications: state.notifications,
      notificationState: state.notifications,
      parkingLots: parkingLotList,
      parkingLotsById,
      payments: state.payments,
      sensorIssues,
      technicalIssues: state.technicalIssues,
      totalSystemStats,
      userBilling: state.userBilling,
      currentActiveSession,
      currentReservation,
      getCardById: (cardId) => memberCardsById[cardId?.trim()] ?? null,
      getReservationByUserId: (userId) => getReservationForUser(state, userId),
      getReservationBySpotId: (spotId) => reservationsBySpotId[spotId] ?? null,
      getSpotsForLot: (lotId) =>
        (state.spotsByLot[lotId] ?? []).map((spot) => {
          const reservation = reservationsBySpotId[spot.id] ?? null;
          const occupant = spot.occupant ?? null;
          const status = getComputedSpotStatus(spot, reservation);
          const isCurrentUserVehicle =
            status === "occupied" &&
            occupant?.userId &&
            occupant.userId === currentUser?.id;

          return {
            ...spot,
            status,
            reservation,
            reservedByUserId: reservation?.userId ?? null,
            reservedByUserName: reservation?.userName ?? null,
            occupiedByUserId: occupant?.userId ?? null,
            occupiedByUserName: occupant?.name ?? null,
            occupiedByRole: occupant?.role ?? null,
            vehiclePlate: occupant?.vehiclePlate ?? null,
            sessionId: occupant?.sessionId ?? null,
            source:
              reservation && status === "reserved"
                ? "reservation"
                : occupant?.source ?? spot.override?.status ?? null,
            overridden: Boolean(spot.override),
            isCurrentUserVehicle,
            isCurrentUserReservation:
              Boolean(currentUser?.id) && reservation?.userId === currentUser.id,
            isReservedForAnotherUser:
              Boolean(reservation?.userId) && reservation.userId !== currentUser?.id,
          };
        }),
      getVisibleHistory: () => {
        if (!currentUser) {
          return [];
        }

        if (currentUser.role === "admin") {
          return state.historyRecords;
        }

        if (currentUser.role === "guest") {
          return state.historyRecords.filter(
            (record) => record.role === "guest" && record.userId === currentUser.id,
          );
        }

        return state.historyRecords.filter((record) => record.userId === currentUser.id);
      },
      getGuestTicketsForCurrentUser: () => {
        if (!currentGuest) {
          return [];
        }

        return state.guestTickets.filter(
          (ticket) =>
            ticket.guestId === currentGuest.id ||
            ticket.vehiclePlate === currentGuest.vehiclePlate,
        );
      },
      setBarrierStatus: (gateId, status) =>
        mutateState((draft) => {
          draft.barrierStates[gateId] = { gateId, status };
        }),
      markNotificationRead: (notificationId) =>
        mutateState((draft) => {
          draft.notifications = draft.notifications.map((item) =>
            item.id === notificationId ? { ...item, isRead: true } : item,
          );
        }),
      reserveSpot: ({ lotId, spot }) => {
        if (!currentUser || currentUser.role === "guest" || currentUser.role === "admin") {
          return { ok: false, type: "forbidden" };
        }

        if (!canUseLotId(currentUser.role, lotId)) {
          return { ok: false, type: "denied" };
        }
        const timestamp = new Date().toISOString();
        let response = { ok: false, type: "blocked" };

        mutateState((draft) => {
          const liveSpot = findSpot(draft, lotId, spot.id);
          const existingReservation = getReservationForUser(draft, currentUser.id, timestamp);
          const activeReservationForUser =
            existingReservation?.effectiveStatus === "active"
              ? existingReservation
              : null;
          const winningReservation = getWinningReservationForSpot(draft, spot.id, timestamp);
          const liveSpotStatus = getComputedSpotStatus(liveSpot ?? { status: "unavailable" }, winningReservation);

          if (!liveSpot || liveSpotStatus !== "available") {
            response = { ok: false, type: "blocked", reservation: winningReservation };
            return;
          }

          if (activeReservationForUser && activeReservationForUser.spotId !== spot.id) {
            response = { ok: false, type: "limit", reservation: activeReservationForUser };
            return;
          }

          if (
            winningReservation &&
            winningReservation.userId !== currentUser.id
          ) {
            response = { ok: false, type: "blocked", reservation: winningReservation };
            return;
          }

          const reservation = {
            id: activeReservationForUser?.id ?? createId("RSV"),
            userId: currentUser.id,
            userName: currentUser.name,
            role: currentUser.role,
            lotId,
            lotName: parkingLotsById[lotId]?.name ?? lotId,
            spotId: spot.id,
            spotLabel: spot.label,
            createdAt: activeReservationForUser?.createdAt ?? timestamp,
            reservedAt: activeReservationForUser?.reservedAt ?? timestamp,
            priority: activeReservationForUser?.priority ?? getReservationSortValue({ createdAt: timestamp }),
            expiresAt: new Date(Date.now() + RESERVATION_WINDOW_MINUTES * 60 * 1000).toISOString(),
            expirationAt: new Date(Date.now() + RESERVATION_WINDOW_MINUTES * 60 * 1000).toISOString(),
            status: "active",
            lockOwner: activeReservationForUser?.lockOwner ?? currentUser.id,
          };

          draft.reservations = [
            ...getReservations(draft).filter((item) => item.id !== reservation.id && item.userId !== currentUser.id),
            reservation,
          ].sort(compareReservations);

          draft.auditLogs.unshift({
            id: createId("AUD"),
            user: currentUser.name,
            role: getRoleLabel(currentUser.role),
            action: "Spot reserved",
            targetLot: parkingLotsById[lotId]?.name ?? lotId,
            spot: spot.label,
            result: "Reservation active",
            timestamp,
          });

          response = { ok: true, reservation };
        });

        return response;
      },
      cancelReservation: (spotId) =>
        mutateState((draft) => {
          const reservation = getReservations(draft).find(
            (item) =>
              item.userId === currentUser?.id &&
              item.spotId === spotId &&
              getReservationStatus(item) === "active",
          );

          if (!reservation) {
            return;
          }

          const cancelledAt = new Date().toISOString();
          draft.auditLogs.unshift({
            id: createId("AUD"),
            user: currentUser?.name ?? "System",
            role: getRoleLabel(currentUser?.role ?? "system"),
            action: "Reservation cancelled",
            targetLot: reservation.lotName,
            spot: reservation.spotLabel,
            result: "Released",
            timestamp: cancelledAt,
          });
          draft.reservations = getReservations(draft).map((item) =>
            item.id === reservation.id
              ? {
                  ...item,
                  status: "cancelled",
                  cancelledAt,
                }
              : item,
          );
        }),
      refreshLotSpots: (lotId) =>
        mutateState((draft) => {
          const nextCount = (draft.refreshCounts[lotId] ?? 0) + 1;
          draft.refreshCounts[lotId] = nextCount;
          draft.lastUpdated[lotId] = new Date().toISOString();

          draft.spotsByLot[lotId] = draft.spotsByLot[lotId].map((spot) => {
            const winningReservation = getWinningReservationForSpot(draft, spot.id);
            const canRandomize =
              !spot.fixed &&
              !spot.override &&
              !spot.sensorFault &&
              !spot.reviewLock &&
              !winningReservation &&
              (!spot.occupant || ["seed occupancy", "sensor refresh"].includes(spot.occupant.source));

            if (!canRandomize) {
              return spot;
            }

            const index = getSpotIndexFromId(spot.id);
            const roll = ((index + 1) * 17 + nextCount * 13) % 9;

            if (spot.status === "available" && roll === 0) {
              return {
                ...spot,
                status: "occupied",
                occupant: {
                  name: `Sensor occupant ${nextCount}-${index + 1}`,
                  userId: `sensor-${lotId}-${nextCount}-${index + 1}`,
                  role: lotId === "p2" ? "staff" : "student",
                  vehiclePlate: `${lotId.toUpperCase()}-SYNC-${index + 1}`,
                  checkInTime: new Date().toISOString(),
                  sessionId: `SENSOR-${lotId}-${nextCount}-${index + 1}`,
                  source: "sensor refresh",
                  ticketSerial: null,
                  fixed: false,
                },
              };
            }

            if (spot.status === "occupied" && roll <= 1) {
              return {
                ...spot,
                status: "available",
                occupant: null,
              };
            }

            return spot;
          });
        }),
      memberCheckIn: ({ cardId, lotId, gateId, spotId, entryTime }) => {
        const card = memberCardsById[cardId?.trim()];
        const timestamp = entryTime ?? new Date().toISOString();

        if (!card) {
          return { ok: false, type: "invalid_card" };
        }

        if (!canUseLotId(card.role, lotId)) {
          return { ok: false, type: "denied" };
        }

        const existingSession = state.activeSessions.find(
          (session) => session.cardId === card.cardId && session.status === "In parking lot",
        );

        if (existingSession) {
          return { ok: false, type: "already_checked_in", session: existingSession };
        }

        const reservation = getReservationForUser(state, card.userId, timestamp);
        const activeReservedSpot =
          reservation?.effectiveStatus === "active"
            ? findSpot(state, reservation.lotId, reservation.spotId)
            : null;

        if (reservation?.effectiveStatus === "active" && reservation.lotId !== lotId) {
          return {
            ok: false,
            type: "reservation_lot_mismatch",
            reservation,
          };
        }

        if (reservation?.effectiveStatus === "conflicted") {
          return {
            ok: false,
            type: "reservation_conflict",
            reservation,
            message: reservation.invalidReason || "Reserved spot is no longer valid.",
          };
        }

        const lotOverride = state.lotOverrides[lotId];
        if (lotOverride?.status === "unavailable" || lotOverride?.status === "pending") {
          return { ok: false, type: "lot_blocked" };
        }

        if (
          reservation?.effectiveStatus === "active" &&
          (
            !activeReservedSpot ||
            activeReservedSpot.sensorFault ||
            activeReservedSpot.reviewLock ||
            (activeReservedSpot.override && activeReservedSpot.override.status !== "available") ||
            activeReservedSpot.status !== "available"
          )
        ) {
          const reason = activeReservedSpot?.sensorFault
            ? "Reserved spot is blocked by sensor fault"
            : activeReservedSpot?.override?.status
              ? `Reserved spot was overridden to ${activeReservedSpot.override.status}`
              : activeReservedSpot?.status === "occupied"
                ? "Reserved spot is no longer free"
                : "Reserved spot is unavailable";
          const ticket = createReservationIssueTicket({
            reservation,
            card,
            spot: activeReservedSpot,
            lotName: parkingLotsById[reservation.lotId]?.name ?? reservation.lotId,
            gateId,
            reason,
            timestamp,
          });

          mutateState((draft) => {
            draft.technicalIssues.unshift(ticket);
            draft.reservations = getReservations(draft).map((item) =>
              item.userId === card.userId &&
              item.spotId === reservation.spotId &&
              getReservationStatus(item, timestamp) === "active"
                ? {
                    ...item,
                    status: "conflicted",
                    invalidReason: reason,
                    invalidatedAt: timestamp,
                  }
                : item,
            );
            draft.auditLogs.unshift({
              id: createId("AUD"),
              user: card.name,
              role: getRoleLabel(card.role),
              action: "Reserved entry blocked",
              targetLot: parkingLotsById[reservation.lotId]?.name ?? reservation.lotId,
              spot: reservation.spotLabel,
              result: "Review required",
              reason,
              timestamp,
            });
          });

          return {
            ok: false,
            type: "reservation_conflict",
            reservation: {
              ...reservation,
              effectiveStatus: "conflicted",
              invalidReason: reason,
            },
            ticket,
          };
        }

        const selectedSpotReservation =
          spotId ? getWinningReservationForSpot(state, spotId, timestamp) : null;
        const reservedSpotForOtherUser =
          selectedSpotReservation &&
          selectedSpotReservation.userId !== card.userId;

        if (reservedSpotForOtherUser) {
          return { ok: false, type: "reserved_for_other" };
        }

        const manuallySelectedSpot =
          spotId && reservation?.effectiveStatus !== "active"
            ? findSpot(state, lotId, spotId)
            : null;
        const selectedSpot =
          (reservation?.effectiveStatus === "active" && activeReservedSpot) ||
          manuallySelectedSpot ||
          (state.spotsByLot[lotId] ?? []).find(
            (spot) =>
              getComputedSpotStatus(spot, getWinningReservationForSpot(state, spot.id, timestamp)) ===
                "available",
          );

        if (!selectedSpot) {
          return { ok: false, type: "full" };
        }

        const selectedSpotWinningReservation = getWinningReservationForSpot(
          state,
          selectedSpot.id,
          timestamp,
        );
        const selectedSpotComputedStatus = getComputedSpotStatus(
          selectedSpot,
          selectedSpotWinningReservation,
        );

        if (
          selectedSpotWinningReservation &&
          selectedSpotWinningReservation.userId !== card.userId
        ) {
          return { ok: false, type: "reserved_for_other" };
        }

        if (
          selectedSpot.sensorFault ||
          selectedSpot.override?.status === "unavailable" ||
          selectedSpotComputedStatus !== "available"
        ) {
          return { ok: false, type: "blocked" };
        }

        const session = {
          id: createId("SES"),
          sessionId: createId("PARK"),
          userId: card.userId,
          userName: card.name,
          role: card.role,
          lotId,
          spotId: selectedSpot.id,
          spotLabel: selectedSpot.label,
          entryGate: gateId,
          exitGate: null,
          entryTime: timestamp,
          exitTime: null,
          status: "In parking lot",
          fee: 0,
          billingStatus: card.role === "admin" ? "Internal" : "Accruing",
          vehiclePlate: card.vehiclePlate,
          cardId: card.cardId,
          ticketSerial: null,
          guestTicketId: null,
          conflict: null,
          source: reservation?.effectiveStatus === "active" ? "reserved check-in" : "normal check-in",
          entryMethod: "card scan",
          paymentType: card.role === "admin" ? "Internal" : "Billing",
          feeRuleReference: card.role === "staff" ? "staff" : card.role === "admin" ? "admin" : "student",
        };

        mutateState((draft) => {
          const spot = findSpot(draft, lotId, selectedSpot.id);
          spot.status = "occupied";
          spot.fixed = true;
          spot.occupant = {
            name: card.name,
            userId: card.userId,
            role: card.role,
            vehiclePlate: card.vehiclePlate,
            checkInTime: timestamp,
            sessionId: session.sessionId,
            source: reservation?.effectiveStatus === "active" ? "reserved check-in" : "normal check-in",
            ticketSerial: null,
            fixed: true,
          };
          draft.activeSessions.unshift(session);
          draft.barrierStates[gateId] = { gateId, status: "open" };
          draft.lastUpdated[lotId] = timestamp;
          draft.reservations = getReservations(draft).map((item) =>
            item.userId === card.userId && item.spotId === selectedSpot.id
              ? {
                  ...item,
                  status: "consumed",
                  consumedAt: timestamp,
                  sessionId: session.sessionId,
                }
              : item,
          );
          draft.auditLogs.unshift({
            id: createId("AUD"),
            user: card.name,
            role: getRoleLabel(card.role),
            action: reservation?.effectiveStatus === "active" ? "Reserved entry granted" : "Entry granted",
            targetLot: parkingLotsById[lotId]?.name ?? lotId,
            spot: selectedSpot.label,
            result: "Barrier open",
            timestamp,
          });
        });

        return {
          ok: true,
          session,
          spot: selectedSpot,
          usedReservation: reservation?.effectiveStatus === "active",
          reservation: reservation?.effectiveStatus === "active" ? reservation : null,
        };
      },
      printGuestTicket: ({ ticketId }) => {
        const ticket = state.guestTickets.find((item) => item.id === ticketId);
        if (!ticket) {
          return { ok: false, type: "missing" };
        }

        const timestamp = new Date().toISOString();
        mutateState((draft) => {
          draft.guestTickets = draft.guestTickets.map((item) =>
            item.id === ticketId
              ? {
                  ...item,
                  printedAt: timestamp,
                  printCount: (item.printCount ?? 0) + 1,
                }
              : item,
          );
          draft.auditLogs.unshift({
            id: createId("AUD"),
            user: currentUser?.name ?? "System",
            role: getRoleLabel(currentUser?.role ?? "system"),
            action: "Printed ticket ready",
            targetLot: parkingLotsById[ticket.lotId]?.name ?? ticket.lotId,
            spot: ticket.spotLabel,
            result: ticket.serial,
            timestamp,
          });
        });

        return { ok: true, printedAt: timestamp };
      },
      memberCheckOut: ({ cardId, gateId, exitTime, operatorReason = "" }) => {
        const card = memberCardsById[cardId?.trim()];
        const timestamp = exitTime ?? new Date().toISOString();

        if (!card) {
          return { ok: false, type: "invalid_card" };
        }

        const session = state.activeSessions.find(
          (item) => item.cardId === card.cardId && item.status === "In parking lot",
        );

        if (!session) {
          const ticket = createReviewTicket({
            session: null,
            spot: null,
            category: "No active session mismatch",
            systemReason: "No active session found for card",
            operatorReason,
            reviewStatus: "manual intervention required",
            attemptedCheckOutTime: timestamp,
            gateId,
          });

          mutateState((draft) => {
            draft.technicalIssues.unshift(ticket);
            draft.auditLogs.unshift({
              id: createId("AUD"),
              user: card.name,
              role: getRoleLabel(card.role),
              action: "Exit blocked",
              targetLot: "",
              spot: "",
              result: "No active session",
              reason: "Technical review required",
              timestamp,
            });
          });

          return { ok: false, type: "no_session", ticket };
        }

        const spot = findSpot(state, session.lotId, session.spotId);
        const mismatchReason =
          session.conflict?.type === "override_conflict" || session.conflict?.type === "lot_override_conflict"
            ? "Confirmed admin overwrite conflict"
            : spot?.sensorFault
              ? "Sensor failure / no signal mismatch"
              : !spot
                ? "Spot record missing"
                : spot.reviewLock && !spot.sensorFault
                  ? "Spot state is under review"
                  : spot.status === "unavailable" && !spot.override
                    ? "Spot is unavailable without trusted session state"
                    : "";

        if (mismatchReason) {
          const autoApproved = Boolean(
            spot?.sensorFault ||
            session.conflict?.type === "override_conflict" ||
            session.conflict?.type === "lot_override_conflict",
          );
          const ticket = createReviewTicket({
            session,
            spot,
            category:
              spot?.sensorFault
                ? "Sensor failure checkout"
                : "Override conflict checkout",
            systemReason: mismatchReason,
            operatorReason,
            reviewStatus: autoApproved ? "approved" : "manual intervention required",
            finalGateResult: autoApproved ? "Auto-approved" : "Held",
            reviewer: autoApproved ? "System review" : "",
            reviewTime: autoApproved ? timestamp : "",
            attemptedCheckOutTime: timestamp,
            gateId,
          });

          mutateState((draft) => {
            draft.technicalIssues.unshift(ticket);
            draft.auditLogs.unshift({
              id: createId("AUD"),
              user: session.userName,
              role: getRoleLabel(session.role),
              action: "Technical ticket created",
              targetLot: parkingLotsById[session.lotId]?.name ?? session.lotId,
              spot: session.spotLabel,
              result: autoApproved ? "Auto-approved" : "Manual intervention required",
              reason: mismatchReason,
              timestamp,
            });
          });

          if (!autoApproved) {
            return { ok: false, type: "review_required", ticket };
          }

          const feeBreakdown = buildFeeBreakdown({
            role: session.role,
            entryTime: session.entryTime,
            exitTime: timestamp,
            technicalAdjustment: spot?.sensorFault ? feeRules.technicalAdjustment : 0,
          });

          mutateState((draft) => {
            const nextSpot = findSpot(draft, session.lotId, session.spotId);
            draft.activeSessions = draft.activeSessions.filter((item) => item.id !== session.id);
            draft.barrierStates[gateId] = { gateId, status: "open" };
            draft.lastUpdated[session.lotId] = timestamp;
            draft.historyRecords.unshift({
              sessionId: session.sessionId,
              userId: session.userId,
              userName: session.userName,
              role: session.role,
              lotId: session.lotId,
              spotId: session.spotId,
              spotLabel: session.spotLabel,
              entryTime: session.entryTime,
              exitTime: timestamp,
              duration: feeBreakdown.duration,
              baseFee: feeBreakdown.baseFee,
              extraFee: feeBreakdown.extraFee,
              penaltyFee: feeBreakdown.penaltyFee,
              adjustmentFee: feeBreakdown.adjustmentFee,
              finalTotal: feeBreakdown.total,
              fee: feeBreakdown.total,
              feeFormula: feeBreakdown.formula,
              feeLineItems: feeBreakdown.lineItems,
              vehiclePlate: session.vehiclePlate,
              paymentStatus: feeBreakdown.paymentStatus,
            });

            if (nextSpot?.sensorFault) {
              nextSpot.status = "occupied";
              nextSpot.occupant = createSafetyHoldOccupant(nextSpot, timestamp);
              nextSpot.fixed = true;
              nextSpot.reviewLock = true;
            } else if (nextSpot?.override?.status) {
              nextSpot.status = nextSpot.override.status;
              nextSpot.occupant = null;
              nextSpot.fixed = true;
              nextSpot.reviewLock = false;
            } else if (nextSpot) {
              nextSpot.status = "available";
              nextSpot.occupant = null;
              nextSpot.fixed = false;
              nextSpot.reviewLock = false;
            }
          });

          return {
            ok: true,
            autoApproved: true,
            technicalTicket: ticket,
            session: {
              ...session,
              exitTime: timestamp,
              duration: feeBreakdown.duration,
            },
            billing: feeBreakdown,
          };
        }

        const feeBreakdown = buildFeeBreakdown({
          role: session.role,
          entryTime: session.entryTime,
          exitTime: timestamp,
        });

        mutateState((draft) => {
          const nextSpot = findSpot(draft, session.lotId, session.spotId);
          draft.activeSessions = draft.activeSessions.filter((item) => item.id !== session.id);
          draft.barrierStates[gateId] = { gateId, status: "open" };
          draft.lastUpdated[session.lotId] = timestamp;
          draft.historyRecords.unshift({
            sessionId: session.sessionId,
            userId: session.userId,
            userName: session.userName,
            role: session.role,
            lotId: session.lotId,
            spotId: session.spotId,
            spotLabel: session.spotLabel,
            entryTime: session.entryTime,
            exitTime: timestamp,
            duration: feeBreakdown.duration,
            baseFee: feeBreakdown.baseFee,
            extraFee: feeBreakdown.extraFee,
            penaltyFee: feeBreakdown.penaltyFee,
            adjustmentFee: feeBreakdown.adjustmentFee,
            finalTotal: feeBreakdown.total,
            fee: feeBreakdown.total,
            feeFormula: feeBreakdown.formula,
            feeLineItems: feeBreakdown.lineItems,
            vehiclePlate: session.vehiclePlate,
            paymentStatus: feeBreakdown.paymentStatus,
          });

          if (nextSpot?.override?.status) {
            nextSpot.status = nextSpot.override.status;
            nextSpot.occupant = null;
            nextSpot.fixed = true;
          } else {
            nextSpot.status = "available";
            nextSpot.occupant = null;
            nextSpot.fixed = false;
          }

          if (nextSpot) {
            nextSpot.reviewLock = false;
          }

          if (session.role === "student" || session.role === "staff") {
            draft.userBilling[session.userId] = {
              userId: session.userId,
              userName: session.userName,
              totalDue: (draft.userBilling[session.userId]?.totalDue ?? 0) + feeBreakdown.total,
              updatedAt: timestamp,
            };
          }

          draft.auditLogs.unshift({
            id: createId("AUD"),
            user: session.userName,
            role: getRoleLabel(session.role),
            action: "Exit granted",
            targetLot: parkingLotsById[session.lotId]?.name ?? session.lotId,
            spot: session.spotLabel,
            result: "Barrier open",
            timestamp,
          });
        });

        return {
          ok: true,
          session: {
            ...session,
            exitTime: timestamp,
            duration: feeBreakdown.duration,
          },
          billing: feeBreakdown,
        };
      },
      issueGuestTicket: ({ visitorName, vehiclePlate, ticketType, lotId, gateId, issuedAt, guestId }) => {
        if (!["guest", "admin"].includes(currentUser?.role)) {
          return { ok: false, type: "forbidden" };
        }

        const timestamp = issuedAt ?? new Date().toISOString();
        const lot = parkingLotsById[lotId];

        if (!lot || !lot.allowedRoles.includes("guest")) {
          return { ok: false, type: "denied" };
        }

        const lotOverride = state.lotOverrides[lotId];
        if (lotOverride?.status === "unavailable" || lotOverride?.status === "pending") {
          return { ok: false, type: "lot_blocked" };
        }

        if (!vehiclePlate?.trim()) {
          return { ok: false, type: "vehicle_required" };
        }

        const existingSession = state.activeSessions.find(
          (session) =>
            session.role === "guest" &&
            session.status === "In parking lot" &&
            (
              (currentUser?.role === "guest" && session.userId === currentUser.id) ||
              session.vehiclePlate === vehiclePlate.trim().toUpperCase()
            ),
        );

        if (existingSession) {
          return { ok: false, type: "already_checked_in", session: existingSession };
        }

        const spot = (state.spotsByLot[lotId] ?? []).find(
          (item) =>
            getComputedSpotStatus(item, getWinningReservationForSpot(state, item.id, timestamp)) ===
            "available",
        );
        if (!spot) {
          return { ok: false, type: "full" };
        }

        const guestProfile =
          (currentUser?.role === "guest" ? currentUser : null) ??
          mockUsersByRole.guest.find((user) => user.id === guestId) ??
          mockUsersByRole.guest.find((user) => user.vehiclePlate === vehiclePlate.trim().toUpperCase()) ??
          {
            id: createId("guest"),
            name: visitorName?.trim() || "Guest Visitor",
            role: "guest",
            vehiclePlate: vehiclePlate.trim().toUpperCase(),
          };

        const ticket = {
          id: createId("GT"),
          serial: `GT-${Date.now().toString().slice(-6)}`,
          type: ticketType,
          lotId,
          spotId: spot.id,
          spotLabel: spot.label,
          guestId: guestProfile.id,
          guestName: guestProfile.name,
          vehiclePlate: vehiclePlate.trim().toUpperCase(),
          issuedBy: currentUser.role === "guest" ? "Self-service kiosk" : currentUser.name,
          issuedAt: timestamp,
          status: "Active",
          printedAt: null,
          printCount: 0,
          printableData: {
            serial: `GT-${Date.now().toString().slice(-6)}`,
            vehiclePlate: vehiclePlate.trim().toUpperCase(),
            lotId,
            spotId: spot.id,
            spotLabel: spot.label,
            issuedAt: timestamp,
          },
        };

        ticket.printableData.serial = ticket.serial;

        const session = {
          id: createId("SES"),
          sessionId: createId("GUEST"),
          userId: guestProfile.id,
          userName: guestProfile.name,
          role: "guest",
          lotId,
          spotId: spot.id,
          spotLabel: spot.label,
          entryGate: gateId,
          exitGate: null,
          entryTime: timestamp,
          exitTime: null,
          status: "In parking lot",
          fee: 0,
          billingStatus: "Direct payment",
          vehiclePlate: vehiclePlate.trim().toUpperCase(),
          cardId: null,
          ticketSerial: ticket.serial,
          guestTicketId: ticket.id,
          conflict: null,
          source: "guest ticket",
          entryMethod: "guest ticket issue",
          paymentType: "Exit payment",
          feeRuleReference: "guest",
        };

        mutateState((draft) => {
          const nextSpot = findSpot(draft, lotId, spot.id);
          nextSpot.status = "occupied";
          nextSpot.fixed = true;
          nextSpot.occupant = {
            name: guestProfile.name,
            userId: guestProfile.id,
            role: "guest",
            vehiclePlate: vehiclePlate.trim().toUpperCase(),
            checkInTime: timestamp,
            sessionId: session.sessionId,
            source: "guest ticket",
            ticketSerial: ticket.serial,
            fixed: true,
          };
          draft.activeSessions.unshift(session);
          draft.guestTickets.unshift(ticket);
          draft.barrierStates[gateId] = { gateId, status: "open" };
          draft.lastUpdated[lotId] = timestamp;
          draft.auditLogs.unshift({
            id: createId("AUD"),
            user: currentUser.name,
            role: getRoleLabel(currentUser.role),
            action: "Guest entry created",
            targetLot: lot.name,
            spot: spot.label,
            result: ticket.serial,
            timestamp,
          });
        });

        return { ok: true, ticket, session, spot };
      },
      getGuestSessionBySerial: (serial) =>
        state.activeSessions.find(
          (session) =>
            session.role === "guest" &&
            session.status === "In parking lot" &&
            session.ticketSerial?.toLowerCase() === serial?.trim().toLowerCase(),
        ) ?? null,
      processGuestPayment: ({
        serial,
        paymentMethod,
        processedAt,
        lostTicket = false,
        vehiclePlate,
        manualAmount,
      }) => {
        const timestamp = processedAt ?? new Date().toISOString();
        const normalizedSerial = serial?.trim().toLowerCase();
        const normalizedPlate = vehiclePlate?.trim().toUpperCase();
        const session = state.activeSessions.find((item) => {
          if (item.role !== "guest") {
            return false;
          }

          if (normalizedSerial && item.ticketSerial?.toLowerCase() === normalizedSerial) {
            return true;
          }

          return lostTicket && normalizedPlate && item.vehiclePlate === normalizedPlate;
        });

        if (!session) {
          const ticket = createReviewTicket({
            session: null,
            spot: null,
            category: lostTicket ? "Lost guest ticket" : "Ticket scan failure",
            systemReason: lostTicket ? "Lost guest ticket" : "Wrong or inactive ticket",
            reviewStatus: "manual intervention required",
            attemptedCheckOutTime: timestamp,
            gateId: "guest-exit",
          });

          mutateState((draft) => {
            draft.technicalIssues.unshift(ticket);
          });

          return { ok: false, type: "no_session", ticket };
        }

        const spot = findSpot(state, session.lotId, session.spotId);
        const autoApproved = Boolean(
          lostTicket &&
          normalizedPlate &&
          session.vehiclePlate === normalizedPlate,
        );

        if (lostTicket) {
          const ticket = createReviewTicket({
            session,
            spot,
            category: "Lost guest ticket",
            systemReason: "Guest payment requires lost ticket review",
            reviewStatus: autoApproved ? "approved" : "manual intervention required",
            finalGateResult: autoApproved ? "Auto-approved" : "Held",
            reviewer: autoApproved ? "System review" : "",
            reviewTime: autoApproved ? timestamp : "",
            attemptedCheckOutTime: timestamp,
            gateId: "guest-exit",
          });

          mutateState((draft) => {
            draft.technicalIssues.unshift(ticket);
          });

          if (!autoApproved) {
            return { ok: false, type: "review_required", ticket };
          }
        }

        const feeBreakdown = buildFeeBreakdown({
          role: "guest",
          entryTime: session.entryTime,
          exitTime: timestamp,
          lostTicket,
          manualAmount,
        });

        const payment = {
          id: createId("GP"),
          paymentId: createId("PAY"),
          sessionId: session.sessionId,
          ticketSerial: session.ticketSerial,
          vehiclePlate: session.vehiclePlate,
          amount: feeBreakdown.total,
          method: paymentMethod,
          createdAt: timestamp,
          status: "Paid",
          lotId: session.lotId,
          spotId: session.spotId,
          spotLabel: session.spotLabel,
          baseFee: feeBreakdown.baseFee,
          extraFee: feeBreakdown.extraFee,
          penaltyFee: feeBreakdown.penaltyFee,
          adjustmentFee: feeBreakdown.adjustmentFee,
          total: feeBreakdown.total,
          duration: feeBreakdown.duration,
          checkInTime: session.entryTime,
          checkOutTime: timestamp,
          lineItems: feeBreakdown.lineItems,
          formula: feeBreakdown.formula,
          lostTicket,
        };

        mutateState((draft) => {
          const nextSpot = findSpot(draft, session.lotId, session.spotId);
          draft.activeSessions = draft.activeSessions.filter((item) => item.id !== session.id);
          draft.guestTickets = draft.guestTickets.map((ticket) =>
            ticket.id === session.guestTicketId
              ? {
                  ...ticket,
                  status: "Closed",
                  closedAt: timestamp,
                }
              : ticket,
          );
          draft.guestPayments.unshift(payment);
          draft.payments.unshift(payment);
          draft.historyRecords.unshift({
            sessionId: session.sessionId,
            userId: session.userId,
            userName: session.userName,
            role: "guest",
            lotId: session.lotId,
            spotId: session.spotId,
            spotLabel: session.spotLabel,
            entryTime: session.entryTime,
            exitTime: timestamp,
            duration: feeBreakdown.duration,
            baseFee: feeBreakdown.baseFee,
            extraFee: feeBreakdown.extraFee,
            penaltyFee: feeBreakdown.penaltyFee,
            adjustmentFee: feeBreakdown.adjustmentFee,
            finalTotal: feeBreakdown.total,
            fee: feeBreakdown.total,
            feeFormula: feeBreakdown.formula,
            feeLineItems: feeBreakdown.lineItems,
            vehiclePlate: session.vehiclePlate,
            paymentStatus: "Paid",
          });
          draft.barrierStates["guest-exit"] = { gateId: "guest-exit", status: "open" };
          draft.lastUpdated[session.lotId] = timestamp;

          if (nextSpot?.override?.status) {
            nextSpot.status = nextSpot.override.status;
            nextSpot.occupant = null;
            nextSpot.fixed = true;
          } else if (nextSpot?.sensorFault) {
            nextSpot.status = "occupied";
            nextSpot.occupant = createSafetyHoldOccupant(nextSpot, timestamp);
            nextSpot.fixed = true;
          } else if (nextSpot) {
            nextSpot.status = "available";
            nextSpot.occupant = null;
            nextSpot.fixed = false;
          }

          draft.auditLogs.unshift({
            id: createId("AUD"),
            user: session.userName,
            role: "Guest",
            action: "Guest payment confirmed",
            targetLot: parkingLotsById[session.lotId]?.name ?? session.lotId,
            spot: session.spotLabel,
            result: "Barrier open",
            timestamp,
          });
        });

        return {
          ok: true,
          payment,
          session: {
            ...session,
            exitTime: timestamp,
            duration: feeBreakdown.duration,
          },
          breakdown: feeBreakdown,
        };
      },
      recordGateException: ({ gate, type, cardId, vehiclePlate, notes, reason }) => {
        if (currentUser?.role !== "admin") {
          return { ok: false, type: "forbidden" };
        }

        if (!reason?.trim()) {
          return { ok: false, type: "reason" };
        }

        const timestamp = new Date().toISOString();
        const exception = {
          id: createId("EX"),
          gate,
          type,
          operatorId: currentUser.id,
          operatorName: currentUser.name,
          role: "Admin",
          cardId: cardId?.trim() || "",
          vehiclePlate: vehiclePlate?.trim().toUpperCase() || "",
          notes: notes?.trim() || "",
          reason: reason.trim(),
          result:
            type === "System control failure"
              ? "Manual intervention required"
              : "Manual override opened",
          timestamp,
        };

        mutateState((draft) => {
          draft.gateExceptions.unshift(exception);
          draft.barrierStates[gate] = { gateId: gate, status: "open" };
          draft.auditLogs.unshift({
            id: createId("AUD"),
            user: currentUser.name,
            role: "Admin",
            action: `Gate exception ${type}`,
            targetLot: gate,
            spot: "",
            result: exception.result,
            reason: exception.reason,
            timestamp,
          });
        });

        return { ok: true, exception };
      },
      overrideSpotStatus: ({ lotId, spotId, newStatus, reason }) => {
        if (currentUser?.role !== "admin") {
          return { ok: false, type: "forbidden" };
        }

        if (!reason?.trim()) {
          return { ok: false, type: "reason" };
        }

        const liveSpot = findSpot(state, lotId, spotId);
        if (!liveSpot || liveSpot.status === newStatus) {
          return { ok: false, type: "same" };
        }

        const timestamp = new Date().toISOString();
        let overrideSummary = null;

        mutateState((draft) => {
          const spot = findSpot(draft, lotId, spotId);
          const activeSession = draft.activeSessions.find((session) => session.spotId === spotId);
          const activeReservationForSpot = getWinningReservationForSpot(
            draft,
            spotId,
            timestamp,
          );
          spot.override = {
            status: newStatus,
            previousStatus: spot.status,
            previousStatusLabel: getRoleLabel(spot.status),
            newStatusLabel: getRoleLabel(newStatus),
            reason: reason.trim(),
            adminName: currentUser.name,
            timestamp,
          };
          spot.status = newStatus;
          spot.fixed = true;

          if (newStatus === "occupied" && !spot.occupant) {
            spot.occupant = {
              name: "Admin hold",
              userId: "admin-hold",
              role: "system",
              vehiclePlate: "-",
              checkInTime: timestamp,
              sessionId: `HOLD-${spot.label}`,
              source: "admin override",
              ticketSerial: null,
              fixed: true,
            };
          }

          if (newStatus !== "occupied" && !activeSession) {
            spot.occupant = null;
          }

          if (activeSession) {
            activeSession.conflict = {
              type: "override_conflict",
              reason: `Spot changed to ${newStatus} while occupied`,
            };
            spot.reviewLock = true;
          }

          if (activeReservationForSpot && newStatus !== "available") {
            draft.reservations = getReservations(draft).map((item) =>
              item.id === activeReservationForSpot.id
                ? {
                    ...item,
                    status: "conflicted",
                    invalidReason: `Reserved spot overridden to ${newStatus}`,
                    invalidatedAt: timestamp,
                  }
                : item,
            );
          }

          overrideSummary = { ...spot.override };

          draft.lastUpdated[lotId] = timestamp;
          draft.auditLogs.unshift({
            id: createId("AUD"),
            user: currentUser.name,
            role: "Admin",
            action: "Spot override",
            targetLot: parkingLotsById[lotId]?.name ?? lotId,
            spot: spot.label,
            result: `${liveSpot.status} to ${newStatus}`,
            reason: activeReservationForSpot && newStatus !== "available"
              ? `${reason.trim()} / Reserved entry invalidated`
              : reason.trim(),
            timestamp,
          });
        });

        return { ok: true, override: overrideSummary };
      },
      overrideLotStatus: ({ lotId, newStatus, reason }) => {
        if (currentUser?.role !== "admin") {
          return { ok: false, type: "forbidden" };
        }

        if (!reason?.trim()) {
          return { ok: false, type: "reason" };
        }

        const timestamp = new Date().toISOString();
        mutateState((draft) => {
          draft.lotOverrides[lotId] = {
            lotId,
            status: newStatus,
            reason: reason.trim(),
            adminName: currentUser.name,
            timestamp,
          };
          draft.activeSessions = draft.activeSessions.map((session) =>
            session.lotId === lotId
              ? {
                  ...session,
                  conflict: {
                    type: "lot_override_conflict",
                    reason: `Lot changed to ${newStatus} while session remained active`,
                  },
                }
              : session,
          );
          if (newStatus !== "available") {
            draft.reservations = getReservations(draft).map((item) =>
              item.lotId === lotId && getReservationStatus(item, timestamp) === "active"
                ? {
                    ...item,
                    status: "conflicted",
                    invalidReason: `Reserved lot overridden to ${newStatus}`,
                    invalidatedAt: timestamp,
                  }
                : item,
            );
          }
          draft.lastUpdated[lotId] = timestamp;
          draft.auditLogs.unshift({
            id: createId("AUD"),
            user: currentUser.name,
            role: "Admin",
            action: "Lot override",
            targetLot: parkingLotsById[lotId]?.name ?? lotId,
            spot: "",
            result: `Set to ${newStatus}`,
            reason: reason.trim(),
            timestamp,
          });
        });

        return { ok: true };
      },
      flagSensorFault: ({ lotId, spotId, reason }) => {
        if (currentUser?.role !== "admin") {
          return { ok: false, type: "forbidden" };
        }

        const timestamp = new Date().toISOString();
        mutateState((draft) => {
          const spot = findSpot(draft, lotId, spotId);
          if (!spot) {
            return;
          }

          spot.sensorFault = {
            status: "No Signal",
            reason: reason?.trim() || "Sensor fault detected",
            flaggedAt: timestamp,
            flaggedBy: currentUser.name,
          };
          spot.reviewLock = true;
          spot.fixed = true;
          if (!spot.occupant) {
            spot.status = "occupied";
            spot.occupant = createSafetyHoldOccupant(spot, timestamp);
          }
          draft.auditLogs.unshift({
            id: createId("AUD"),
            user: currentUser.name,
            role: "Admin",
            action: "Sensor fault flagged",
            targetLot: parkingLotsById[lotId]?.name ?? lotId,
            spot: spot.label,
            result: "Review required",
            reason: spot.sensorFault.reason,
            timestamp,
          });
        });

        return { ok: true };
      },
      clearSensorFault: ({ lotId, spotId }) => {
        if (currentUser?.role !== "admin") {
          return { ok: false, type: "forbidden" };
        }

        const timestamp = new Date().toISOString();
        mutateState((draft) => {
          const spot = findSpot(draft, lotId, spotId);
          if (!spot?.sensorFault) {
            return;
          }

          spot.sensorFault = null;
          spot.reviewLock = false;
          if (!spot.occupant || spot.occupant.source === "sensor fault hold") {
            spot.status = spot.override?.status ?? "available";
            spot.occupant = null;
            spot.fixed = Boolean(spot.override);
          }

          draft.auditLogs.unshift({
            id: createId("AUD"),
            user: currentUser.name,
            role: "Admin",
            action: "Sensor fault cleared",
            targetLot: parkingLotsById[lotId]?.name ?? lotId,
            spot: spot.label,
            result: "Monitoring restored",
            timestamp,
          });
        });

        return { ok: true };
      },
      reviewTechnicalIssue: ({ ticketId, decision, reviewerNotes = "" }) => {
        if (currentUser?.role !== "admin") {
          return { ok: false, type: "forbidden" };
        }

        const existing = state.technicalIssues.find((ticket) => ticket.id === ticketId);
        if (!existing) {
          return { ok: false, type: "missing" };
        }

        const timestamp = new Date().toISOString();
        let response = { ok: true, ticket: null };

        mutateState((draft) => {
          const ticket = draft.technicalIssues.find((item) => item.id === ticketId);
          ticket.reviewStatus =
            decision === "approve"
              ? "approved"
              : decision === "deny"
                ? "denied"
                : "manual intervention required";
          ticket.finalGateResult =
            decision === "approve"
              ? "Barrier open"
              : decision === "deny"
                ? "Blocked"
                : "Manual intervention required";
          ticket.reviewer = currentUser.name;
          ticket.reviewTime = timestamp;
          ticket.operatorReason = reviewerNotes || ticket.operatorReason;

          if (decision === "approve" && ticket.sessionId) {
            const session = draft.activeSessions.find((item) => item.sessionId === ticket.sessionId);
            if (session) {
              const spot = findSpot(draft, session.lotId, session.spotId);
              const feeBreakdown = buildFeeBreakdown({
                role: session.role,
                entryTime: session.entryTime,
                exitTime: timestamp,
                technicalAdjustment:
                  ticket.category === "Sensor failure checkout" ? feeRules.technicalAdjustment : 0,
              });
              const guestReviewPayment =
                session.role === "guest"
                  ? {
                      id: createId("GP"),
                      paymentId: createId("PAY"),
                      sessionId: session.sessionId,
                      ticketSerial: session.ticketSerial,
                      vehiclePlate: session.vehiclePlate,
                      amount: feeBreakdown.total,
                      method: "Manual settlement",
                      createdAt: timestamp,
                      status: "Paid",
                      lotId: session.lotId,
                      spotId: session.spotId,
                      spotLabel: session.spotLabel,
                      baseFee: feeBreakdown.baseFee,
                      extraFee: feeBreakdown.extraFee,
                      penaltyFee: feeBreakdown.penaltyFee,
                      adjustmentFee: feeBreakdown.adjustmentFee,
                      total: feeBreakdown.total,
                      duration: feeBreakdown.duration,
                      lineItems: feeBreakdown.lineItems,
                      formula: feeBreakdown.formula,
                      lostTicket: ticket.category === "Lost guest ticket",
                    }
                  : null;

              draft.activeSessions = draft.activeSessions.filter((item) => item.sessionId !== ticket.sessionId);
              draft.barrierStates[ticket.gateId || "exit-main"] = {
                gateId: ticket.gateId || "exit-main",
                status: "open",
              };
              draft.historyRecords.unshift({
                sessionId: session.sessionId,
                userId: session.userId,
                userName: session.userName,
                role: session.role,
                lotId: session.lotId,
                spotId: session.spotId,
                spotLabel: session.spotLabel,
                entryTime: session.entryTime,
                exitTime: timestamp,
                duration: feeBreakdown.duration,
                baseFee: feeBreakdown.baseFee,
                extraFee: feeBreakdown.extraFee,
                penaltyFee: feeBreakdown.penaltyFee,
                adjustmentFee: feeBreakdown.adjustmentFee,
                finalTotal: feeBreakdown.total,
                fee: feeBreakdown.total,
                feeFormula: feeBreakdown.formula,
                feeLineItems: feeBreakdown.lineItems,
                vehiclePlate: session.vehiclePlate,
                paymentStatus:
                  session.role === "guest" ? "Paid" : feeBreakdown.paymentStatus,
              });

              if (session.role === "student" || session.role === "staff") {
                draft.userBilling[session.userId] = {
                  userId: session.userId,
                  userName: session.userName,
                  totalDue: (draft.userBilling[session.userId]?.totalDue ?? 0) + feeBreakdown.total,
                  updatedAt: timestamp,
                };
              }

              if (guestReviewPayment) {
                draft.guestTickets = draft.guestTickets.map((guestTicket) =>
                  guestTicket.id === session.guestTicketId
                    ? {
                        ...guestTicket,
                        status: "Closed",
                        closedAt: timestamp,
                      }
                    : guestTicket,
                );
                draft.guestPayments.unshift(guestReviewPayment);
                draft.payments.unshift(guestReviewPayment);
              }

              if (spot?.sensorFault) {
                spot.status = "occupied";
                spot.occupant = createSafetyHoldOccupant(spot, timestamp);
                spot.fixed = true;
                spot.reviewLock = true;
              } else if (spot?.override?.status) {
                spot.status = spot.override.status;
                spot.occupant = null;
                spot.fixed = true;
                spot.reviewLock = false;
              } else if (spot) {
                spot.status = "available";
                spot.occupant = null;
                spot.fixed = false;
                spot.reviewLock = false;
              }
            }
          }

          draft.auditLogs.unshift({
            id: createId("AUD"),
            user: currentUser.name,
            role: "Admin",
            action: "Technical issue reviewed",
            targetLot: ticket.lotName,
            spot: ticket.spotLabel,
            result: ticket.reviewStatus,
            reason: reviewerNotes || ticket.systemReason,
            timestamp,
          });

          response = { ok: true, ticket };
        });

        return response;
      },
      submitPayment: (payload) => {
        const payment = {
          id: createId("PAY"),
          createdAt: new Date().toISOString(),
          ...payload,
        };

        mutateState((draft) => {
          draft.payments.unshift(payment);

          if (payment.status === "Paid") {
            const existingIndex = draft.historyRecords.findIndex(
              (record) => record.sessionId === payment.sessionId,
            );

            if (existingIndex >= 0) {
              draft.historyRecords[existingIndex] = {
                ...draft.historyRecords[existingIndex],
                baseFee: payment.baseFee ?? draft.historyRecords[existingIndex].baseFee,
                extraFee: payment.extraFee ?? draft.historyRecords[existingIndex].extraFee,
                penaltyFee: payment.penaltyFee ?? draft.historyRecords[existingIndex].penaltyFee,
                adjustmentFee: payment.adjustmentFee ?? draft.historyRecords[existingIndex].adjustmentFee,
                finalTotal: payment.amount,
                fee: payment.amount,
                feeFormula: payment.formula ?? draft.historyRecords[existingIndex].feeFormula,
                feeLineItems: payment.lineItems ?? draft.historyRecords[existingIndex].feeLineItems,
                paymentStatus: "Paid",
              };
            }

            if (payment.userId && draft.userBilling[payment.userId]) {
              draft.userBilling[payment.userId] = {
                ...draft.userBilling[payment.userId],
                totalDue: Math.max(0, (draft.userBilling[payment.userId]?.totalDue ?? 0) - payment.amount),
                updatedAt: payment.createdAt,
              };
            }
          }
        });

        return payment;
      },
    }),
    [
      activeReservation,
      activeReservations,
      currentGuest,
      currentActiveSession,
      currentReservation,
      currentUser,
      memberCards,
      memberCardsById,
      parkingLotList,
      parkingLotsById,
      reservationsBySpotId,
      sensorIssues,
      state,
      totalSystemStats,
    ],
  );

  return <AppStoreContext.Provider value={value}>{children}</AppStoreContext.Provider>;
}

export function useAppData() {
  const context = useContext(AppStoreContext);
  if (!context) {
    throw new Error("useAppData must be used inside AppDataProvider");
  }

  return context;
}
