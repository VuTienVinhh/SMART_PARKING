import { parkingLotsById } from "../data/mockData";

const lotSeeds = {
  p1: 11,
  p2: 23,
  p3: 37,
};

const baseOccupiedCounts = {
  p1: 45,
  p2: 48,
  p3: 98,
};

const spotStatusLabels = {
  available: "Available",
  occupied: "Occupied",
  pending: "Pending",
  reserved: "Reserved",
  unavailable: "Unavailable",
};

function buildLabel(prefix, index) {
  return `${prefix}-${String(101 + index).padStart(3, "0")}`;
}

function buildSpotScore({ lotId, index, refreshCount }) {
  const seed = lotSeeds[lotId] ?? 13;
  return (seed * 7919 + (index + 1) * 1543 + refreshCount * 2971 + (index % 7) * 911) % 100000;
}

function getOccupiedIndexSet(lotId, refreshCount) {
  const total = parkingLotsById[lotId]?.totalSlots ?? 0;
  const occupiedCount = Math.min(baseOccupiedCounts[lotId] ?? 0, total);

  return new Set(
    Array.from({ length: total }, (_, index) => ({
      index,
      score: buildSpotScore({ lotId, index, refreshCount }),
    }))
      .sort((left, right) => left.score - right.score)
      .slice(0, occupiedCount)
      .map((item) => item.index),
  );
}

export function buildLotSpots(lotId) {
  const total = parkingLotsById[lotId]?.totalSlots ?? 0;
  const prefix = parkingLotsById[lotId]?.spotPrefix ?? "A";

  return Array.from({ length: total }).map((_, index) => ({
    id: `${lotId}-spot-${index + 1}`,
    lotId,
    label: buildLabel(prefix, index),
  }));
}

export function getSpotStatusLabel(status) {
  return spotStatusLabels[status] ?? status;
}

function deriveLotStatus(availableSlots, totalSlots) {
  if (availableSlots <= 0) {
    return {
      status: "full",
      statusLabel: "Full",
    };
  }

  if (availableSlots <= Math.max(2, Math.ceil(totalSlots * 0.1))) {
    return {
      status: "limited",
      statusLabel: "Limited",
    };
  }

  return {
    status: "available",
    statusLabel: "Available",
  };
}

export function getLotSpots(
  lotId,
  refreshCount,
  activeReservation,
  slotOverrides = {},
  sessionAssignments = {},
) {
  const spots = buildLotSpots(lotId);
  const occupiedIndexSet = getOccupiedIndexSet(lotId, refreshCount);

  return spots.map((spot, index) => {
    const baseStatus = occupiedIndexSet.has(index) ? "occupied" : "available";
    const override = slotOverrides[spot.id] ?? null;
    const hasReservation = activeReservation?.spotId === spot.id;
    const activeSession = sessionAssignments[spot.id] ?? null;

    if (override?.status && override.status !== "available") {
      return {
        ...spot,
        baseStatus,
        status: override.status,
        override,
        activeSession,
      };
    }

    if (activeSession) {
      return {
        ...spot,
        baseStatus,
        status: "occupied",
        activeSession,
        override,
      };
    }

    if (hasReservation) {
      return {
        ...spot,
        baseStatus,
        status: "reserved",
        reservedByUserId: activeReservation.userId,
        reservedAt: activeReservation.reservedAt,
        override,
      };
    }

    return {
      ...spot,
      baseStatus,
      status: override?.status === "available" ? "available" : baseStatus,
      override,
    };
  });
}

export function summarizeLotSpots(lot, spots) {
  const counts = spots.reduce(
    (summary, spot) => ({
      ...summary,
      [spot.status]: (summary[spot.status] ?? 0) + 1,
      overrides: summary.overrides + (spot.override ? 1 : 0),
    }),
    {
      available: 0,
      occupied: 0,
      pending: 0,
      reserved: 0,
      unavailable: 0,
      overrides: 0,
    },
  );

  const availableSlots = counts.available;
  const occupiedSlots = lot.totalSlots - availableSlots;
  const lotStatus = deriveLotStatus(availableSlots, lot.totalSlots);

  return {
    ...lot,
    occupiedSlots,
    availableSlots,
    pendingSlots: counts.pending,
    reservedSlots: counts.reserved,
    unavailableSlots: counts.unavailable,
    overrideCount: counts.overrides,
    status: lotStatus.status,
    statusLabel: lotStatus.statusLabel,
  };
}

export function summarizeSystemLots(parkingLots) {
  return parkingLots.reduce(
    (summary, lot) => ({
      occupied: summary.occupied + lot.occupiedSlots,
      available: summary.available + lot.availableSlots,
      total: summary.total + lot.totalSlots,
    }),
    {
      occupied: 0,
      available: 0,
      total: 0,
    },
  );
}

export function getSpotStatusTone(status) {
  const palette = {
    available: "bg-emerald-500/15 text-emerald-700 ring-emerald-500/30",
    occupied: "bg-rose-500/15 text-rose-700 ring-rose-500/30",
    pending: "bg-amber-500/18 text-amber-700 ring-amber-500/30",
    reserved: "bg-yellow-300/35 text-yellow-900 ring-yellow-400/50",
    unavailable: "bg-slate-300/65 text-slate-700 ring-slate-400/60",
    mine: "bg-emerald-500/22 text-emerald-900 ring-emerald-500/45",
  };

  return palette[status] ?? "bg-slate-200 text-slate-600 ring-slate-300";
}
