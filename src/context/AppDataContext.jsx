import { createContext, useContext, useEffect, useMemo, useState } from "react";
import {
  mockActiveSessions,
  mockAuditLogs,
  mockBarrierStates,
  mockGateExceptions,
  mockGuestPayments,
  mockGuestTickets,
  mockHistory,
  mockMemberCards,
  mockNotifications,
  mockUserBilling,
  parkingLots as baseParkingLots,
  parkingLotsById as baseParkingLotsById,
} from "../data/mockData";
import {
  getLotSpots,
  getSpotStatusLabel,
  summarizeLotSpots,
  summarizeSystemLots,
} from "../utils/parking";
import { canAccessLot } from "../utils/access";
import { diffMinutes, formatDurationFromMinutes } from "../utils/date";
import { readStorage, writeStorage } from "../utils/storage";
import { useAuth } from "./AuthContext";

const AppDataContext = createContext(null);

const RESERVATION_KEY = "iot-spms-active-reservation";
const REFRESH_KEY = "iot-spms-refresh-counts";
const NOTIFICATION_KEY = "iot-spms-notifications";
const PAYMENT_KEY = "iot-spms-payments";
const LAST_UPDATED_KEY = "iot-spms-last-updated";
const HISTORY_KEY = "iot-spms-history-records";
const SLOT_OVERRIDE_KEY = "iot-spms-slot-overrides";
const AUDIT_LOG_KEY = "iot-spms-audit-logs";
const ACTIVE_SESSION_KEY = "iot-spms-active-sessions";
const GUEST_TICKET_KEY = "iot-spms-guest-tickets";
const GUEST_PAYMENT_KEY = "iot-spms-guest-payments";
const GATE_EXCEPTION_KEY = "iot-spms-gate-exceptions";
const BARRIER_STATE_KEY = "iot-spms-barrier-states";
const BILLING_KEY = "iot-spms-user-billing";

const initialRefreshCounts = Object.fromEntries(baseParkingLots.map((lot) => [lot.id, 0]));
const initialLastUpdated = Object.fromEntries(
  baseParkingLots.map((lot) => [lot.id, lot.sensorSummary.lastUpdated]),
);

function generateId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function calculateMemberFee(role, entryTime, exitTime) {
  if (role === "staff") {
    return { fee: 0, paymentStatus: "Exempt" };
  }

  if (role === "admin") {
    return { fee: 0, paymentStatus: "Internal" };
  }

  const minutes = diffMinutes(entryTime, exitTime);
  const blocks = Math.max(1, Math.ceil(minutes / 60));
  return {
    fee: blocks * 4000,
    paymentStatus: "Pending",
  };
}

function calculateGuestFee(entryTime, exitTime, lostTicket = false) {
  if (lostTicket) {
    return 50000;
  }

  const minutes = diffMinutes(entryTime, exitTime);
  const blocks = Math.max(1, Math.ceil(minutes / 60));
  return blocks * 10000;
}

export function AppDataProvider({ children }) {
  const { currentUser } = useAuth();
  const [activeReservation, setActiveReservation] = useState(() =>
    readStorage(RESERVATION_KEY, null),
  );
  const [refreshCounts, setRefreshCounts] = useState(() =>
    readStorage(REFRESH_KEY, initialRefreshCounts),
  );
  const [notificationState, setNotificationState] = useState(() =>
    readStorage(NOTIFICATION_KEY, mockNotifications),
  );
  const [payments, setPayments] = useState(() => readStorage(PAYMENT_KEY, []));
  const [lastUpdated, setLastUpdated] = useState(() =>
    readStorage(LAST_UPDATED_KEY, initialLastUpdated),
  );
  const [historyRecords, setHistoryRecords] = useState(() =>
    readStorage(HISTORY_KEY, mockHistory),
  );
  const [activeSessions, setActiveSessions] = useState(() =>
    readStorage(ACTIVE_SESSION_KEY, mockActiveSessions),
  );
  const [guestTickets, setGuestTickets] = useState(() =>
    readStorage(GUEST_TICKET_KEY, mockGuestTickets),
  );
  const [guestPayments, setGuestPayments] = useState(() =>
    readStorage(GUEST_PAYMENT_KEY, mockGuestPayments),
  );
  const [gateExceptions, setGateExceptions] = useState(() =>
    readStorage(GATE_EXCEPTION_KEY, mockGateExceptions),
  );
  const [barrierStates, setBarrierStates] = useState(() =>
    readStorage(BARRIER_STATE_KEY, mockBarrierStates),
  );
  const [userBilling, setUserBilling] = useState(() =>
    readStorage(BILLING_KEY, mockUserBilling),
  );
  const [slotOverrides, setSlotOverrides] = useState(() =>
    readStorage(SLOT_OVERRIDE_KEY, {}),
  );
  const [auditLogs, setAuditLogs] = useState(() =>
    readStorage(AUDIT_LOG_KEY, mockAuditLogs),
  );
  const scopedReservation =
    currentUser && activeReservation?.userId === currentUser.id ? activeReservation : null;

  useEffect(() => writeStorage(RESERVATION_KEY, activeReservation), [activeReservation]);
  useEffect(() => writeStorage(REFRESH_KEY, refreshCounts), [refreshCounts]);
  useEffect(() => writeStorage(NOTIFICATION_KEY, notificationState), [notificationState]);
  useEffect(() => writeStorage(PAYMENT_KEY, payments), [payments]);
  useEffect(() => writeStorage(LAST_UPDATED_KEY, lastUpdated), [lastUpdated]);
  useEffect(() => writeStorage(HISTORY_KEY, historyRecords), [historyRecords]);
  useEffect(() => writeStorage(ACTIVE_SESSION_KEY, activeSessions), [activeSessions]);
  useEffect(() => writeStorage(GUEST_TICKET_KEY, guestTickets), [guestTickets]);
  useEffect(() => writeStorage(GUEST_PAYMENT_KEY, guestPayments), [guestPayments]);
  useEffect(() => writeStorage(GATE_EXCEPTION_KEY, gateExceptions), [gateExceptions]);
  useEffect(() => writeStorage(BARRIER_STATE_KEY, barrierStates), [barrierStates]);
  useEffect(() => writeStorage(BILLING_KEY, userBilling), [userBilling]);
  useEffect(() => writeStorage(SLOT_OVERRIDE_KEY, slotOverrides), [slotOverrides]);
  useEffect(() => writeStorage(AUDIT_LOG_KEY, auditLogs), [auditLogs]);

  const sessionAssignments = useMemo(
    () =>
      Object.fromEntries(
        activeSessions
          .filter((session) => session.status === "In parking lot" && session.assignedSpotId)
          .map((session) => [session.assignedSpotId, session]),
      ),
    [activeSessions],
  );

  const spotsByLot = useMemo(
    () =>
      Object.fromEntries(
        baseParkingLots.map((lot) => [
          lot.id,
          getLotSpots(
            lot.id,
            refreshCounts[lot.id] ?? 0,
            scopedReservation,
            slotOverrides,
            sessionAssignments,
          ),
        ]),
      ),
    [refreshCounts, scopedReservation, sessionAssignments, slotOverrides],
  );

  const parkingLots = useMemo(
    () =>
      baseParkingLots.map((lot) =>
        summarizeLotSpots(lot, spotsByLot[lot.id] ?? []),
      ),
    [spotsByLot],
  );

  const parkingLotsById = useMemo(
    () => Object.fromEntries(parkingLots.map((lot) => [lot.id, lot])),
    [parkingLots],
  );

  const totalSystemStats = useMemo(
    () => summarizeSystemLots(parkingLots),
    [parkingLots],
  );

  const memberCardsById = useMemo(
    () => Object.fromEntries(mockMemberCards.map((card) => [card.cardId, card])),
    [],
  );

  const value = useMemo(
    () => ({
      parkingLots,
      parkingLotsById,
      totalSystemStats,
      auditLogs,
      activeReservation: scopedReservation,
      activeSessions,
      barrierStates,
      gateExceptions,
      guestPayments,
      guestTickets,
      memberCards: mockMemberCards,
      notificationState,
      payments,
      userBilling,
      lastUpdated,
      getCardById: (cardId) => memberCardsById[cardId?.trim()] ?? null,
      getGuestSessionBySerial: (serial) =>
        activeSessions.find(
          (session) =>
            session.role === "guest" &&
            session.ticketSerial?.toLowerCase() === serial?.trim().toLowerCase(),
        ) ?? null,
      getSpotsForLot: (lotId) => spotsByLot[lotId] ?? [],
      refreshLotSpots: (lotId) => {
        setRefreshCounts((current) => ({
          ...current,
          [lotId]: (current[lotId] ?? 0) + 1,
        }));
        setLastUpdated((current) => ({
          ...current,
          [lotId]: new Date().toISOString(),
        }));
      },
      setBarrierStatus: (gateId, status) => {
        setBarrierStates((current) => ({
          ...current,
          [gateId]: {
            gateId,
            status,
          },
        }));
      },
      reserveSpot: ({ lotId, spot }) => {
        if (!currentUser) {
          return { ok: false, type: "auth" };
        }

        if (spot.status !== "available") {
          return { ok: false, type: "blocked" };
        }

        if (scopedReservation && scopedReservation.spotId !== spot.id) {
          return { ok: false, type: "limit" };
        }

        const nextReservation = {
          lotId,
          lotName: parkingLotsById[lotId]?.name ?? baseParkingLotsById[lotId]?.name,
          userId: currentUser.id,
          userName: currentUser.name,
          spotId: spot.id,
          spotLabel: spot.label,
          reservedAt: new Date().toISOString(),
        };

        setActiveReservation(nextReservation);
        return { ok: true, reservation: nextReservation };
      },
      cancelReservation: (spotId) => {
        if (scopedReservation?.spotId === spotId) {
          setActiveReservation(null);
        }
      },
      overrideSpotStatus: ({ lotId, spotId, newStatus, reason }) => {
        if (currentUser?.role !== "admin") {
          return { ok: false, type: "forbidden" };
        }

        const lot = parkingLotsById[lotId];
        const targetSpot = spotsByLot[lotId]?.find((spot) => spot.id === spotId);
        const trimmedReason = reason?.trim();

        if (!lot || !targetSpot) {
          return { ok: false, type: "missing" };
        }

        if (!trimmedReason) {
          return { ok: false, type: "reason" };
        }

        if (!newStatus || targetSpot.status === newStatus) {
          return { ok: false, type: "same" };
        }

        const timestamp = new Date().toISOString();
        const override = {
          spotId,
          lotId,
          status: newStatus,
          previousStatus: targetSpot.status,
          previousStatusLabel: getSpotStatusLabel(targetSpot.status),
          newStatusLabel: getSpotStatusLabel(newStatus),
          reason: trimmedReason,
          adminName: currentUser.name,
          timestamp,
        };

        setSlotOverrides((current) => ({
          ...current,
          [spotId]: override,
        }));
        setLastUpdated((current) => ({
          ...current,
          [lotId]: timestamp,
        }));

        if (activeReservation?.spotId === spotId) {
          setActiveReservation(null);
        }

        setActiveSessions((current) =>
          current.filter((session) => session.assignedSpotId !== spotId),
        );

        setGuestTickets((current) =>
          current.map((ticket) =>
            ticket.assignedSpotId === spotId && ticket.status === "Active"
              ? {
                  ...ticket,
                  status: "Closed",
                  closedAt: timestamp,
                }
              : ticket,
          ),
        );

        setAuditLogs((current) => [
          {
            id: `a-slot-${Date.now()}`,
            user: currentUser.name,
            role: "Admin",
            action: `Spot override ${targetSpot.label}`,
            targetLot: lot.name,
            result: `${override.previousStatusLabel} to ${override.newStatusLabel}`,
            reason: trimmedReason,
            timestamp,
          },
          ...current,
        ]);

        return { ok: true, override };
      },
      memberCheckIn: ({ cardId, lotId, gateId, entryTime }) => {
        const timestamp = entryTime ?? new Date().toISOString();
        const card = memberCardsById[cardId?.trim()];
        const lot = parkingLotsById[lotId];

        if (!card || card.role === "guest") {
          return { ok: false, type: "invalid_card" };
        }

        if (!lot) {
          return { ok: false, type: "missing_lot" };
        }

        if (!canAccessLot({ role: card.role }, lot)) {
          return { ok: false, type: "denied" };
        }

        const existingSession = activeSessions.find(
          (session) => session.cardId === card.cardId && session.status === "In parking lot",
        );

        if (existingSession) {
          return { ok: false, type: "already_checked_in", session: existingSession };
        }

        const targetSpot = (spotsByLot[lotId] ?? []).find((spot) => spot.status === "available");

        if (!targetSpot) {
          return { ok: false, type: "full" };
        }

        const session = {
          id: generateId("SES"),
          sessionId: generateId("PARK"),
          userId: card.userId,
          userName: card.name,
          cardId: card.cardId,
          role: card.role,
          lotId,
          entryGate: gateId,
          exitGate: null,
          entryTime: timestamp,
          exitTime: null,
          status: "In parking lot",
          fee: 0,
          billingStatus: card.role === "student" ? "Accruing" : "Exempt",
          vehiclePlate: card.vehiclePlate,
          assignedSpotId: targetSpot.id,
          assignedSpotLabel: targetSpot.label,
        };

        setActiveSessions((current) => [session, ...current]);
        setBarrierStates((current) => ({
          ...current,
          [gateId]: { gateId, status: "open" },
        }));
        setLastUpdated((current) => ({
          ...current,
          [lotId]: timestamp,
        }));
        setAuditLogs((current) => [
          {
            id: generateId("a-entry"),
            user: card.name,
            role: card.role.charAt(0).toUpperCase() + card.role.slice(1),
            action: "Card check-in",
            targetLot: lot.name,
            reason: card.cardId,
            result: `Approved at ${gateId}`,
            timestamp,
          },
          ...current,
        ]);

        return { ok: true, session, spot: targetSpot };
      },
      memberCheckOut: ({ cardId, gateId, exitTime }) => {
        const timestamp = exitTime ?? new Date().toISOString();
        const card = memberCardsById[cardId?.trim()];

        if (!card || card.role === "guest") {
          return { ok: false, type: "invalid_card" };
        }

        const session = activeSessions.find(
          (item) => item.cardId === card.cardId && item.status === "In parking lot",
        );

        if (!session) {
          return { ok: false, type: "no_session" };
        }

        const lot = parkingLotsById[session.lotId];
        const durationMinutes = diffMinutes(session.entryTime, timestamp);
        const duration = formatDurationFromMinutes(durationMinutes);
        const billing = calculateMemberFee(card.role, session.entryTime, timestamp);
        const finalizedSession = {
          ...session,
          exitGate: gateId,
          exitTime: timestamp,
          status: "Completed",
          fee: billing.fee,
          duration,
          billingStatus: billing.paymentStatus,
        };

        setActiveSessions((current) => current.filter((item) => item.id !== session.id));
        setBarrierStates((current) => ({
          ...current,
          [gateId]: { gateId, status: "open" },
        }));
        setLastUpdated((current) => ({
          ...current,
          [session.lotId]: timestamp,
        }));
        setAuditLogs((current) => [
          {
            id: generateId("a-exit"),
            user: card.name,
            role: card.role.charAt(0).toUpperCase() + card.role.slice(1),
            action: "Card check-out",
            targetLot: lot?.name ?? session.lotId,
            reason: card.cardId,
            result: `Completed at ${gateId}`,
            timestamp,
          },
          ...current,
        ]);
        setHistoryRecords((current) => [
          {
            sessionId: finalizedSession.sessionId,
            userId: finalizedSession.userId,
            userName: finalizedSession.userName,
            role: finalizedSession.role,
            lotId: finalizedSession.lotId,
            entryTime: finalizedSession.entryTime,
            exitTime: finalizedSession.exitTime,
            duration,
            fee: billing.fee,
            vehiclePlate: finalizedSession.vehiclePlate,
            paymentStatus: billing.paymentStatus,
          },
          ...current,
        ]);

        if (billing.fee > 0) {
          setUserBilling((current) => ({
            ...current,
            [finalizedSession.userId]: {
              userId: finalizedSession.userId,
              userName: finalizedSession.userName,
              totalDue: (current[finalizedSession.userId]?.totalDue ?? 0) + billing.fee,
              updatedAt: timestamp,
            },
          }));
        }

        return { ok: true, session: finalizedSession, durationMinutes, billing };
      },
      issueGuestTicket: ({ visitorName, vehiclePlate, ticketType, lotId, gateId, issuedAt }) => {
        if (currentUser?.role !== "admin") {
          return { ok: false, type: "forbidden" };
        }

        const timestamp = issuedAt ?? new Date().toISOString();
        const lot = parkingLotsById[lotId];
        const targetSpot = (spotsByLot[lotId] ?? []).find((spot) => spot.status === "available");

        if (!lot) {
          return { ok: false, type: "missing_lot" };
        }

        if (!lot.allowedRoles.includes("guest")) {
          return { ok: false, type: "denied" };
        }

        if (!vehiclePlate?.trim()) {
          return { ok: false, type: "vehicle_required" };
        }

        if (!targetSpot) {
          return { ok: false, type: "full" };
        }

        const ticket = {
          id: generateId("GT"),
          serial: `GT-${Date.now().toString().slice(-6)}`,
          type: ticketType,
          lotId,
          vehiclePlate: vehiclePlate.trim().toUpperCase(),
          visitorName: visitorName?.trim() || "Guest Visitor",
          issuedBy: currentUser.name,
          issuedAt: timestamp,
          status: "Active",
          assignedSpotId: targetSpot.id,
        };

        const session = {
          id: generateId("SES"),
          sessionId: generateId("GUEST"),
          guestTicketId: ticket.id,
          ticketSerial: ticket.serial,
          userId: null,
          userName: ticket.visitorName,
          role: "guest",
          lotId,
          entryGate: gateId,
          exitGate: null,
          entryTime: timestamp,
          exitTime: null,
          status: "In parking lot",
          fee: 0,
          billingStatus: "Direct payment",
          vehiclePlate: ticket.vehiclePlate,
          assignedSpotId: targetSpot.id,
          assignedSpotLabel: targetSpot.label,
        };

        setGuestTickets((current) => [ticket, ...current]);
        setActiveSessions((current) => [session, ...current]);
        setBarrierStates((current) => ({
          ...current,
          [gateId]: { gateId, status: "open" },
        }));
        setLastUpdated((current) => ({
          ...current,
          [lotId]: timestamp,
        }));
        setAuditLogs((current) => [
          {
            id: generateId("a-ticket"),
            user: currentUser.name,
            role: "Admin",
            action: "Guest ticket issued",
            targetLot: lot.name,
            reason: `${ticket.type} / ${ticket.serial}`,
            result: `Activated for ${ticket.vehiclePlate}`,
            timestamp,
          },
          ...current,
        ]);

        return { ok: true, ticket, session, spot: targetSpot };
      },
      processGuestPayment: ({
        serial,
        paymentMethod,
        processedAt,
        lostTicket = false,
        vehiclePlate,
        manualAmount,
      }) => {
        if (currentUser?.role !== "admin") {
          return { ok: false, type: "forbidden" };
        }

        const timestamp = processedAt ?? new Date().toISOString();
        const normalizedSerial = serial?.trim().toLowerCase();
        const normalizedPlate = vehiclePlate?.trim().toUpperCase();
        const session = activeSessions.find((item) => {
          if (item.role !== "guest" || item.status !== "In parking lot") {
            return false;
          }

          if (normalizedSerial && item.ticketSerial?.toLowerCase() === normalizedSerial) {
            return true;
          }

          return lostTicket && normalizedPlate && item.vehiclePlate === normalizedPlate;
        });

        if (!session) {
          return { ok: false, type: "no_session" };
        }

        const lot = parkingLotsById[session.lotId];
        const fee =
          Number.isFinite(Number(manualAmount)) && Number(manualAmount) > 0
            ? Number(manualAmount)
            : calculateGuestFee(session.entryTime, timestamp, lostTicket);
        const durationMinutes = diffMinutes(session.entryTime, timestamp);
        const duration = formatDurationFromMinutes(durationMinutes);
        const payment = {
          id: generateId("GP"),
          paymentId: generateId("GPPAY"),
          ticketSerial: session.ticketSerial,
          sessionId: session.sessionId,
          amount: fee,
          method: paymentMethod,
          createdAt: timestamp,
          status: "Paid",
          lotId: session.lotId,
          vehiclePlate: session.vehiclePlate,
          lostTicket,
        };

        setGuestPayments((current) => [payment, ...current]);
        setPayments((current) => [payment, ...current]);
        setActiveSessions((current) => current.filter((item) => item.id !== session.id));
        setGuestTickets((current) =>
          current.map((ticket) =>
            ticket.id === session.guestTicketId
              ? {
                  ...ticket,
                  status: lostTicket ? "Lost Ticket Closed" : "Closed",
                  closedAt: timestamp,
                }
              : ticket,
          ),
        );
        setBarrierStates((current) => ({
          ...current,
          "guest-exit": { gateId: "guest-exit", status: "open" },
        }));
        setLastUpdated((current) => ({
          ...current,
          [session.lotId]: timestamp,
        }));
        setAuditLogs((current) => [
          {
            id: generateId("a-guest-pay"),
            user: currentUser.name,
            role: "Admin",
            action: lostTicket ? "Lost ticket settlement" : "Guest payment",
            targetLot: lot?.name ?? session.lotId,
            reason: session.ticketSerial ?? session.vehiclePlate,
            result: `${payment.method} / ${payment.amount}`,
            timestamp,
          },
          ...current,
        ]);
        setHistoryRecords((current) => [
          {
            sessionId: session.sessionId,
            userId: session.guestTicketId,
            userName: session.userName,
            role: "guest",
            lotId: session.lotId,
            entryTime: session.entryTime,
            exitTime: timestamp,
            duration,
            fee,
            vehiclePlate: session.vehiclePlate,
            paymentStatus: "Paid",
          },
          ...current,
        ]);

        return { ok: true, session, payment, durationMinutes, duration };
      },
      recordGateException: ({
        gate,
        type,
        cardId,
        vehiclePlate,
        notes,
        reason,
      }) => {
        if (currentUser?.role !== "admin") {
          return { ok: false, type: "forbidden" };
        }

        const trimmedReason = reason?.trim();

        if (!trimmedReason) {
          return { ok: false, type: "reason" };
        }

        const timestamp = new Date().toISOString();
        const resultLabel =
          type === "System control failure"
            ? "Manual intervention required"
            : "Manual override opened";
        const exception = {
          id: generateId("EX"),
          gate,
          type,
          operatorId: currentUser.id,
          operatorName: currentUser.name,
          role: "Admin",
          cardId: cardId?.trim() || "",
          vehiclePlate: vehiclePlate?.trim().toUpperCase() || "",
          notes: notes?.trim() || "",
          reason: trimmedReason,
          result: resultLabel,
          timestamp,
        };

        setGateExceptions((current) => [exception, ...current]);
        setBarrierStates((current) => ({
          ...current,
          [gate]: { gateId: gate, status: "open" },
        }));
        setAuditLogs((current) => [
          {
            id: generateId("a-exception"),
            user: currentUser.name,
            role: "Admin",
            action: `Gate exception ${type}`,
            targetLot: gate,
            reason: trimmedReason,
            result: exception.result,
            timestamp,
          },
          ...current,
        ]);

        return { ok: true, exception };
      },
      markNotificationRead: (notificationId) => {
        setNotificationState((current) =>
          current.map((item) =>
            item.id === notificationId ? { ...item, isRead: true } : item,
          ),
        );
      },
      submitPayment: (payload) => {
        const payment = {
          id: `PAY-${Date.now()}`,
          createdAt: new Date().toISOString(),
          ...payload,
        };
        setPayments((current) => [payment, ...current]);

        if (payment.status === "Paid") {
          setHistoryRecords((current) => {
            const existingIndex = current.findIndex(
              (record) => record.sessionId === payment.sessionId,
            );

            if (existingIndex >= 0) {
              return current.map((record, index) =>
                index === existingIndex
                  ? {
                      ...record,
                      fee: payment.amount,
                      lotId: payment.lotId,
                      paymentStatus: "Paid",
                      userName: payment.userName ?? record.userName,
                      vehiclePlate: payment.vehiclePlate ?? record.vehiclePlate,
                    }
                  : record,
              );
            }

            return [
              {
                sessionId: payment.sessionId,
                userId: payment.userId,
                userName: payment.userName ?? currentUser?.name ?? "User",
                role: payment.role ?? currentUser?.role ?? "guest",
                lotId: payment.lotId,
                entryTime: payment.entryTime ?? payment.createdAt,
                exitTime: payment.exitTime ?? payment.createdAt,
                duration: payment.duration ?? "Payment",
                fee: payment.amount,
                vehiclePlate: payment.vehiclePlate ?? "59A2-123.45",
                paymentStatus: "Paid",
              },
              ...current,
            ];
          });
        }

        return payment;
      },
      getVisibleHistory: () => {
        if (!currentUser) {
          return [];
        }

        if (currentUser.role === "admin") {
          return historyRecords;
        }

        return historyRecords.filter((record) => record.userId === currentUser.id);
      },
    }),
    [
      activeReservation,
      activeSessions,
      auditLogs,
      barrierStates,
      currentUser,
      gateExceptions,
      guestPayments,
      guestTickets,
      historyRecords,
      lastUpdated,
      memberCardsById,
      notificationState,
      parkingLots,
      parkingLotsById,
      payments,
      refreshCounts,
      sessionAssignments,
      scopedReservation,
      slotOverrides,
      spotsByLot,
      totalSystemStats,
      userBilling,
    ],
  );

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
}

export function useAppData() {
  const context = useContext(AppDataContext);
  if (!context) {
    throw new Error("useAppData must be used inside AppDataProvider");
  }

  return context;
}
