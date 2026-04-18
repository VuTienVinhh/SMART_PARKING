import { parkingLots } from "./mockData";

function buildMemberUser({
  id,
  name,
  role,
  code,
  email,
  cardId,
  vehiclePlate,
  allowedLots,
}) {
  const parts = name.split(" ");

  return {
    id,
    name,
    role,
    code,
    email,
    cardId,
    vehiclePlate,
    allowedLots,
    avatarInitials: `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase(),
  };
}

function buildGuestUser({ id, name, code, email, vehiclePlate }) {
  const parts = name.split(" ");

  return {
    id,
    name,
    role: "guest",
    code,
    email,
    vehiclePlate,
    allowedLots: ["p1", "p3"],
    avatarInitials: `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase(),
  };
}

export const mockStudents = [
  buildMemberUser({
    id: "student-01",
    name: "Nguyen Minh Anh",
    role: "student",
    code: "2112345",
    email: "minh.anh@hcmut.edu.vn",
    cardId: "CARD-2112345",
    vehiclePlate: "59A2-123.45",
    allowedLots: ["p1", "p3"],
  }),
  buildMemberUser({
    id: "student-02",
    name: "Le Thanh Nhan",
    role: "student",
    code: "2112011",
    email: "thanh.nhan@hcmut.edu.vn",
    cardId: "CARD-2112011",
    vehiclePlate: "59B3-128.76",
    allowedLots: ["p1", "p3"],
  }),
  buildMemberUser({
    id: "student-03",
    name: "Tran Gia Bao",
    role: "student",
    code: "2112984",
    email: "gia.bao@hcmut.edu.vn",
    cardId: "CARD-2112984",
    vehiclePlate: "59C1-411.21",
    allowedLots: ["p1", "p3"],
  }),
  buildMemberUser({
    id: "student-04",
    name: "Pham Thu Ha",
    role: "student",
    code: "2112760",
    email: "thu.ha@hcmut.edu.vn",
    cardId: "CARD-2112760",
    vehiclePlate: "59D1-552.34",
    allowedLots: ["p1", "p3"],
  }),
  buildMemberUser({
    id: "student-05",
    name: "Vo Duc Khang",
    role: "student",
    code: "2112651",
    email: "duc.khang@hcmut.edu.vn",
    cardId: "CARD-2112651",
    vehiclePlate: "59E1-187.89",
    allowedLots: ["p1", "p3"],
  }),
  buildMemberUser({
    id: "student-06",
    name: "Bui Hoang Linh",
    role: "student",
    code: "2112472",
    email: "hoang.linh@hcmut.edu.vn",
    cardId: "CARD-2112472",
    vehiclePlate: "59F1-603.17",
    allowedLots: ["p1", "p3"],
  }),
  buildMemberUser({
    id: "student-07",
    name: "Dang Gia Han",
    role: "student",
    code: "2112559",
    email: "gia.han@hcmut.edu.vn",
    cardId: "CARD-2112559",
    vehiclePlate: "59G2-774.90",
    allowedLots: ["p1", "p3"],
  }),
  buildMemberUser({
    id: "student-08",
    name: "Do Quynh Trang",
    role: "student",
    code: "2112238",
    email: "quynh.trang@hcmut.edu.vn",
    cardId: "CARD-2112238",
    vehiclePlate: "59H1-320.56",
    allowedLots: ["p1", "p3"],
  }),
  buildMemberUser({
    id: "student-09",
    name: "Huynh Thanh Son",
    role: "student",
    code: "2112901",
    email: "thanh.son@hcmut.edu.vn",
    cardId: "CARD-2112901",
    vehiclePlate: "59K1-468.62",
    allowedLots: ["p1", "p3"],
  }),
  buildMemberUser({
    id: "student-10",
    name: "Ngo Bao Chau",
    role: "student",
    code: "2112417",
    email: "bao.chau@hcmut.edu.vn",
    cardId: "CARD-2112417",
    vehiclePlate: "59L1-286.14",
    allowedLots: ["p1", "p3"],
  }),
];

export const mockStaff = [
  buildMemberUser({
    id: "staff-01",
    name: "Le Quoc Huy",
    role: "staff",
    code: "STAFF-102",
    email: "quoc.huy@hcmut.edu.vn",
    cardId: "CARD-STAFF-102",
    vehiclePlate: "59C1-345.67",
    allowedLots: ["p1", "p2", "p3"],
  }),
  buildMemberUser({
    id: "staff-02",
    name: "Tran Phuong Nam",
    role: "staff",
    code: "STAFF-114",
    email: "phuong.nam@hcmut.edu.vn",
    cardId: "CARD-STAFF-114",
    vehiclePlate: "51H-722.16",
    allowedLots: ["p1", "p2", "p3"],
  }),
  buildMemberUser({
    id: "staff-03",
    name: "Nguyen Thi Yen",
    role: "staff",
    code: "STAFF-119",
    email: "thi.yen@hcmut.edu.vn",
    cardId: "CARD-STAFF-119",
    vehiclePlate: "51A-981.25",
    allowedLots: ["p1", "p2", "p3"],
  }),
  buildMemberUser({
    id: "staff-04",
    name: "Pham Quang Tuan",
    role: "staff",
    code: "STAFF-121",
    email: "quang.tuan@hcmut.edu.vn",
    cardId: "CARD-STAFF-121",
    vehiclePlate: "51G-731.09",
    allowedLots: ["p1", "p2", "p3"],
  }),
  buildMemberUser({
    id: "staff-05",
    name: "Vo Thanh Hien",
    role: "staff",
    code: "STAFF-125",
    email: "thanh.hien@hcmut.edu.vn",
    cardId: "CARD-STAFF-125",
    vehiclePlate: "51K-480.77",
    allowedLots: ["p1", "p2", "p3"],
  }),
  buildMemberUser({
    id: "staff-06",
    name: "Bui Ngoc Mai",
    role: "staff",
    code: "STAFF-133",
    email: "ngoc.mai@hcmut.edu.vn",
    cardId: "CARD-STAFF-133",
    vehiclePlate: "51L-654.38",
    allowedLots: ["p1", "p2", "p3"],
  }),
];

export const mockGuests = [
  buildGuestUser({
    id: "guest-01",
    name: "Tran Bao Ngoc",
    code: "GUEST-201",
    email: "bao.ngoc@guest.iotspms.vn",
    vehiclePlate: "51G-889.90",
  }),
  buildGuestUser({
    id: "guest-02",
    name: "Pham Gia Linh",
    code: "GUEST-202",
    email: "gia.linh@guest.iotspms.vn",
    vehiclePlate: "51G-551.24",
  }),
  buildGuestUser({
    id: "guest-03",
    name: "Do Minh Tuan",
    code: "GUEST-203",
    email: "minh.tuan@guest.iotspms.vn",
    vehiclePlate: "50H-447.18",
  }),
  buildGuestUser({
    id: "guest-04",
    name: "Nguyen Thu Trang",
    code: "GUEST-204",
    email: "thu.trang@guest.iotspms.vn",
    vehiclePlate: "50F-802.44",
  }),
  buildGuestUser({
    id: "guest-05",
    name: "Le Thanh Binh",
    code: "GUEST-205",
    email: "thanh.binh@guest.iotspms.vn",
    vehiclePlate: "50M-319.07",
  }),
  buildGuestUser({
    id: "guest-06",
    name: "Hoang Kim Oanh",
    code: "GUEST-206",
    email: "kim.oanh@guest.iotspms.vn",
    vehiclePlate: "50T-955.62",
  }),
];

export const mockAdmins = [
  buildMemberUser({
    id: "admin-01",
    name: "Pham Thi Lan",
    role: "admin",
    code: "ADMIN-01",
    email: "lan.admin@hcmut.edu.vn",
    cardId: "CARD-ADMIN-01",
    vehiclePlate: "51A-000.19",
    allowedLots: ["p1", "p2", "p3"],
  }),
  buildMemberUser({
    id: "admin-02",
    name: "Nguyen Quoc Dat",
    role: "admin",
    code: "ADMIN-02",
    email: "quoc.dat@hcmut.edu.vn",
    cardId: "CARD-ADMIN-02",
    vehiclePlate: "51B-112.45",
    allowedLots: ["p1", "p2", "p3"],
  }),
];

export const mockUsersByRole = {
  student: mockStudents,
  staff: mockStaff,
  guest: mockGuests,
  admin: mockAdmins,
};

export const mockUsersList = [
  ...mockStudents,
  ...mockStaff,
  ...mockGuests,
  ...mockAdmins,
];

export const mockUsers = {
  student: mockStudents[0],
  staff: mockStaff[0],
  guest: mockGuests[0],
  admin: mockAdmins[0],
};

function cloneUserRecord(user, overrides = {}) {
  return {
    ...user,
    isActive: overrides.isActive ?? true,
    source: overrides.source ?? "HCMUT_DATACORE",
    syncedAt: overrides.syncedAt ?? null,
    deactivatedAt: overrides.deactivatedAt ?? null,
    deactivatedReason: overrides.deactivatedReason ?? "",
    localOnly: overrides.localOnly ?? false,
  };
}

export function getDatacoreUserSource() {
  return mockUsersList.map((user) => cloneUserRecord(user));
}

export function createLocalUserDirectorySeed() {
  const upstream = getDatacoreUserSource();
  const staleDirectory = upstream
    .filter((user) => user.id !== "student-10")
    .map((user) => {
      if (user.id === "staff-06") {
        return {
          ...user,
          role: "student",
          allowedLots: ["p1", "p3"],
          source: "LOCAL_CACHE",
        };
      }

      return {
        ...user,
        source: "LOCAL_CACHE",
      };
    });

  staleDirectory.push(
    cloneUserRecord(
      {
        id: "legacy-guest-archive",
        name: "Pham Legacy User",
        role: "guest",
        code: "LEGACY-01",
        email: "legacy.user@archive.iotspms.vn",
        cardId: null,
        vehiclePlate: "59Z-000.01",
        allowedLots: ["p1", "p3"],
        avatarInitials: "PL",
      },
      {
        source: "LOCAL_CACHE",
        localOnly: true,
      },
    ),
  );

  return staleDirectory;
}

function buildLabel(prefix, index) {
  return `${prefix}-${String(101 + index).padStart(3, "0")}`;
}

function createSpot(lot, index) {
  return {
    id: `${lot.id}-spot-${index + 1}`,
    lotId: lot.id,
    label: buildLabel(lot.spotPrefix, index),
    status: "available",
    occupant: null,
    override: null,
    reviewLock: false,
    sensorFault: null,
    fixed: false,
    pendingReservation: null,
    metadata: {},
  };
}

function createOccupant({
  name,
  userId,
  role,
  vehiclePlate,
  checkInTime,
  sessionId,
  source,
  ticketSerial = null,
  fixed = true,
}) {
  return {
    name,
    userId,
    role,
    vehiclePlate,
    checkInTime,
    sessionId,
    source,
    ticketSerial,
    fixed,
  };
}

function createGenericOccupant(lotId, index, label) {
  const sourceRole = lotId === "p2" ? "staff" : index % 5 === 0 ? "guest" : "student";
  const namePrefix = sourceRole === "staff" ? "Staff" : sourceRole === "guest" ? "Guest" : "Student";
  return createOccupant({
    name: `${namePrefix} ${index + 1}`,
    userId: `${lotId}-seed-${index + 1}`,
    role: sourceRole,
    vehiclePlate: `${lotId.toUpperCase()}-${String(index + 1).padStart(3, "0")}`,
    checkInTime: `2026-04-11T${String(6 + (index % 8)).padStart(2, "0")}:${String((index * 7) % 60).padStart(2, "0")}:00+07:00`,
    sessionId: `SEED-${lotId.toUpperCase()}-${index + 1}`,
    source: "seed occupancy",
    fixed: false,
  });
}

function createParkingSession({
  id,
  sessionId,
  user,
  role,
  lotId,
  spotId,
  spotLabel,
  entryTime,
  source,
  entryGate,
  ticketSerial = null,
  guestTicketId = null,
}) {
  return {
    id,
    sessionId,
    userId: user.id,
    userName: user.name,
    role,
    lotId,
    spotId,
    spotLabel,
    entryGate,
    exitGate: null,
    entryTime,
    exitTime: null,
    status: "In parking lot",
    fee: 0,
    billingStatus: role === "guest" ? "Direct payment" : role === "admin" ? "Internal" : "Accruing",
    vehiclePlate: user.vehiclePlate,
    cardId: user.cardId ?? null,
    ticketSerial,
    guestTicketId,
    conflict: null,
    source,
    entryMethod: role === "guest" ? "guest ticket issue" : "card scan",
    paymentType: role === "guest" ? "Exit payment" : role === "admin" ? "Internal" : "Billing",
    feeRuleReference: role === "guest" ? "guest" : role === "staff" ? "staff" : role === "admin" ? "admin" : "student",
  };
}

export const feeRules = {
  student: {
    baseHour: 4000,
    description: "VND 4,000 per hour block",
  },
  staff: {
    baseHour: 3000,
    description: "VND 3,000 per hour block",
  },
  guest: {
    baseHour: 10000,
    description: "VND 10,000 per hour block",
  },
  lostTicketPenalty: 50000,
  overtimePenalty: 15000,
  technicalAdjustment: 5000,
  overrideAdjustment: 5000,
};

export function createInitialAppState() {
  const spotsByLot = Object.fromEntries(
    parkingLots.map((lot) => [
      lot.id,
      Array.from({ length: lot.totalSlots }, (_, index) => createSpot(lot, index)),
    ]),
  );

  const activeSessions = [];
  const guestTickets = [];
  const guestPayments = [];
  const payments = [];
  const technicalIssues = [];
  const gateExceptions = [
    {
      id: "ex-001",
      gate: "manual-gate",
      type: "System control failure",
      operatorId: mockAdmins[0].id,
      operatorName: mockAdmins[0].name,
      role: "Admin",
      cardId: mockAdmins[0].cardId,
      vehiclePlate: mockAdmins[0].vehiclePlate,
      notes: "Barrier released during controller restart",
      reason: "Controller offline",
      result: "Manual intervention required",
      timestamp: "2026-04-11T09:04:00+07:00",
    },
  ];

  const auditLogs = [
    {
      id: "audit-001",
      user: mockAdmins[0].name,
      role: "Admin",
      action: "System review opened",
      targetLot: "Parking Lot 3",
      spot: "C-110",
      result: "Ticket queued",
      timestamp: "2026-04-11T09:05:00+07:00",
    },
  ];

  const seededSessions = [
    {
      id: "act-001",
      sessionId: "LIVE-P1-001",
      user: mockStudents[0],
      role: "student",
      lotId: "p1",
      spotIndex: 0,
      entryTime: "2026-04-11T07:15:00+07:00",
      source: "normal check-in",
      entryGate: "entry-main",
    },
    {
      id: "act-002",
      sessionId: "LIVE-P2-001",
      user: mockStaff[0],
      role: "staff",
      lotId: "p2",
      spotIndex: 0,
      entryTime: "2026-04-11T07:05:00+07:00",
      source: "normal check-in",
      entryGate: "entry-main",
    },
    {
      id: "act-003",
      sessionId: "LIVE-P1-002",
      user: mockStaff[1],
      role: "staff",
      lotId: "p1",
      spotIndex: 1,
      entryTime: "2026-04-11T07:28:00+07:00",
      source: "normal check-in",
      entryGate: "entry-main",
    },
    {
      id: "act-004",
      sessionId: "LIVE-P3-001",
      user: mockGuests[0],
      role: "guest",
      lotId: "p3",
      spotIndex: 0,
      entryTime: "2026-04-11T08:12:00+07:00",
      source: "guest ticket",
      entryGate: "guest-entry",
      ticketSerial: "GT-240101",
      guestTicketId: "guest-ticket-001",
    },
    {
      id: "act-005",
      sessionId: "LIVE-P3-002",
      user: mockStudents[1],
      role: "student",
      lotId: "p3",
      spotIndex: 1,
      entryTime: "2026-04-11T08:26:00+07:00",
      source: "normal check-in",
      entryGate: "entry-main",
    },
    {
      id: "act-006",
      sessionId: "LIVE-P2-002",
      user: mockStaff[2],
      role: "staff",
      lotId: "p2",
      spotIndex: 2,
      entryTime: "2026-04-11T06:50:00+07:00",
      source: "normal check-in",
      entryGate: "entry-main",
    },
  ];

  seededSessions.forEach((seed) => {
    const spot = spotsByLot[seed.lotId][seed.spotIndex];
    const session = createParkingSession({
      id: seed.id,
      sessionId: seed.sessionId,
      user: seed.user,
      role: seed.role,
      lotId: seed.lotId,
      spotId: spot.id,
      spotLabel: spot.label,
      entryTime: seed.entryTime,
      source: seed.source,
      entryGate: seed.entryGate,
      ticketSerial: seed.ticketSerial,
      guestTicketId: seed.guestTicketId,
    });

    spot.status = "occupied";
    spot.fixed = true;
    spot.occupant = createOccupant({
      name: seed.user.name,
      userId: seed.user.id,
      role: seed.role,
      vehiclePlate: seed.user.vehiclePlate,
      checkInTime: seed.entryTime,
      sessionId: seed.sessionId,
      source: seed.source,
      ticketSerial: seed.ticketSerial,
      fixed: true,
    });
    activeSessions.push(session);
  });

  const guestSpot = spotsByLot.p3[0];
  guestTickets.push({
    id: "guest-ticket-001",
    serial: "GT-240101",
    type: "QR paper ticket",
    lotId: "p3",
    spotId: guestSpot.id,
    spotLabel: guestSpot.label,
    guestId: mockGuests[0].id,
    guestName: mockGuests[0].name,
    vehiclePlate: mockGuests[0].vehiclePlate,
    issuedBy: mockAdmins[0].name,
    issuedAt: "2026-04-11T08:10:00+07:00",
    status: "Active",
    printedAt: "2026-04-11T08:11:00+07:00",
    printCount: 1,
    printableData: {
      serial: "GT-240101",
      vehiclePlate: mockGuests[0].vehiclePlate,
      lotId: "p3",
      spotId: guestSpot.id,
      spotLabel: guestSpot.label,
      issuedAt: "2026-04-11T08:10:00+07:00",
    },
  });

  const faultSpot = spotsByLot.p3[1];
  faultSpot.sensorFault = {
    status: "No Signal",
    reason: "Safety hold applied",
    flaggedAt: "2026-04-11T08:40:00+07:00",
    flaggedBy: mockAdmins[0].name,
  };
  faultSpot.reviewLock = true;
  faultSpot.fixed = true;
  technicalIssues.push({
    id: "tech-001",
    category: "Sensor failure checkout",
    userName: mockStudents[1].name,
    userId: mockStudents[1].id,
    role: "student",
    lotId: "p3",
    lotName: "Parking Lot 3",
    spotId: faultSpot.id,
    spotLabel: faultSpot.label,
    vehiclePlate: mockStudents[1].vehiclePlate,
    checkInTime: "2026-04-11T08:26:00+07:00",
    attemptedCheckOutTime: null,
    currentSessionData: "Active session protected by sensor safety hold",
    currentSpotData: "Occupied / Sensor Fault / Review locked",
    systemReason: "Sensor failure / no signal mismatch",
    operatorReason: "",
    reviewStatus: "pending review",
    finalGateResult: "Held",
    reviewer: "",
    reviewTime: "",
    sessionId: "LIVE-P3-002",
    gateId: "exit-main",
  });

  const conflictSpot = spotsByLot.p2[2];
  conflictSpot.override = {
    status: "unavailable",
    previousStatus: "occupied",
    reason: "Maintenance hold applied while vehicle still parked",
    adminName: mockAdmins[0].name,
    timestamp: "2026-04-11T08:42:00+07:00",
  };
  conflictSpot.status = "unavailable";
  conflictSpot.fixed = true;
  activeSessions.find((session) => session.sessionId === "LIVE-P2-002").conflict = {
    type: "override_conflict",
    reason: "Spot changed to unavailable while occupied",
  };
  technicalIssues.push({
    id: "tech-002",
    category: "Override conflict checkout",
    userName: mockStaff[2].name,
    userId: mockStaff[2].id,
    role: "staff",
    lotId: "p2",
    lotName: "Parking Lot 2",
    spotId: conflictSpot.id,
    spotLabel: conflictSpot.label,
    vehiclePlate: mockStaff[2].vehiclePlate,
    checkInTime: "2026-04-11T06:50:00+07:00",
    attemptedCheckOutTime: null,
    currentSessionData: "Session flagged by override conflict",
    currentSpotData: "Unavailable / Occupant retained",
    systemReason: "Confirmed admin overwrite conflict",
    operatorReason: "",
    reviewStatus: "approved",
    finalGateResult: "Auto-approved",
    reviewer: mockAdmins[0].name,
    reviewTime: "2026-04-11T08:44:00+07:00",
    sessionId: "LIVE-P2-002",
    gateId: "exit-main",
  });

  const targetOccupancy = {
    p1: 45,
    p2: 48,
    p3: 98,
  };

  Object.entries(targetOccupancy).forEach(([lotId, target]) => {
    const spots = spotsByLot[lotId];
    let occupiedCount = spots.filter((spot) => spot.status !== "available").length;
    let cursor = 3;

    while (occupiedCount < target && cursor < spots.length) {
      const spot = spots[cursor];
      if (spot.status === "available") {
        spot.status = "occupied";
        spot.fixed = false;
        spot.occupant = createGenericOccupant(lotId, cursor, spot.label);
        occupiedCount += 1;
      }
      cursor += 1;
    }
  });

  const historyRecords = [
    {
      sessionId: "SPMS-2026-0408-01",
      userId: mockStudents[3].id,
      userName: mockStudents[3].name,
      role: "student",
      lotId: "p1",
      spotId: "p1-spot-15",
      spotLabel: "A-115",
    entryTime: "2026-04-08T07:20:00+07:00",
    exitTime: "2026-04-08T11:45:00+07:00",
    duration: "4h 25m",
    baseFee: 20000,
    extraFee: 0,
    penaltyFee: 0,
    adjustmentFee: 0,
    finalTotal: 20000,
    fee: 20000,
    vehiclePlate: mockStudents[3].vehiclePlate,
    paymentStatus: "Paid",
    feeFormula: "Student hourly",
    feeLineItems: [{ category: "base", label: "Student parking (5 hour blocks)", amount: 20000 }],
  },
    {
      sessionId: "SPMS-2026-0409-04",
      userId: mockGuests[1].id,
      userName: mockGuests[1].name,
      role: "guest",
      lotId: "p3",
      spotId: "p3-spot-18",
      spotLabel: "C-118",
    entryTime: "2026-04-09T09:15:00+07:00",
    exitTime: "2026-04-09T13:10:00+07:00",
    duration: "3h 55m",
    baseFee: 40000,
    extraFee: 0,
    penaltyFee: 0,
    adjustmentFee: 0,
    finalTotal: 40000,
    fee: 40000,
    vehiclePlate: mockGuests[1].vehiclePlate,
    paymentStatus: "Paid",
    feeFormula: "Guest hourly",
    feeLineItems: [{ category: "base", label: "Guest parking (4 hour blocks)", amount: 40000 }],
  },
    {
      sessionId: "SPMS-2026-0410-02",
      userId: mockStaff[4].id,
      userName: mockStaff[4].name,
      role: "staff",
      lotId: "p2",
      spotId: "p2-spot-12",
      spotLabel: "B-112",
    entryTime: "2026-04-10T06:55:00+07:00",
    exitTime: "2026-04-10T17:08:00+07:00",
    duration: "10h 13m",
    baseFee: 33000,
    extraFee: 0,
    penaltyFee: 0,
    adjustmentFee: 0,
    finalTotal: 33000,
    fee: 33000,
    vehiclePlate: mockStaff[4].vehiclePlate,
    paymentStatus: "Paid",
    feeFormula: "Staff hourly",
    feeLineItems: [{ category: "base", label: "Staff parking (11 hour blocks)", amount: 33000 }],
  },
    {
      sessionId: "SPMS-2026-0411-01",
      userId: mockStudents[5].id,
      userName: mockStudents[5].name,
      role: "student",
      lotId: "p3",
      spotId: "p3-spot-14",
      spotLabel: "C-114",
    entryTime: "2026-04-11T06:35:00+07:00",
    exitTime: "2026-04-11T08:20:00+07:00",
    duration: "1h 45m",
    baseFee: 8000,
    extraFee: 0,
    penaltyFee: 0,
    adjustmentFee: 0,
    finalTotal: 8000,
    fee: 8000,
    vehiclePlate: mockStudents[5].vehiclePlate,
    paymentStatus: "Pending",
    feeFormula: "Student hourly",
    feeLineItems: [{ category: "base", label: "Student parking (2 hour blocks)", amount: 8000 }],
  },
  ];

  const notifications = [
    {
      id: "n1",
      type: "capacity",
      title: "Parking Lot 2 is near capacity",
      message: "Only 2 staff slots remain available.",
      isRead: false,
      createdAt: "2026-04-11T08:55:00+07:00",
      targetRole: "all",
    },
    {
      id: "n2",
      type: "sensor",
      title: "Sensor safety hold applied",
      message: "Parking Lot 3 spot C-102 requires review before exit.",
      isRead: false,
      createdAt: "2026-04-11T08:42:00+07:00",
      targetRole: "admin",
    },
  ];

  const userBilling = {
    [mockStudents[5].id]: {
      userId: mockStudents[5].id,
      userName: mockStudents[5].name,
      totalDue: 8000,
      updatedAt: "2026-04-11T08:20:00+07:00",
    },
    [mockStaff[4].id]: {
      userId: mockStaff[4].id,
      userName: mockStaff[4].name,
      totalDue: 0,
      updatedAt: "2026-04-10T17:08:00+07:00",
    },
  };

  const lastUpdated = Object.fromEntries(
    parkingLots.map((lot) => [lot.id, lot.sensorSummary.lastUpdated]),
  );

  const barrierStates = {
    "entry-main": { gateId: "entry-main", status: "closed" },
    "exit-main": { gateId: "exit-main", status: "closed" },
    "guest-entry": { gateId: "guest-entry", status: "closed" },
    "guest-exit": { gateId: "guest-exit", status: "closed" },
    "manual-gate": { gateId: "manual-gate", status: "closed" },
  };

  const initialUserDirectory = createLocalUserDirectorySeed();
  const initialSyncTime = "2026-04-11T08:30:00+07:00";

  return {
    reservations: [],
    barrierStates,
    gateExceptions,
    guestPayments,
    guestTickets,
    historyRecords,
    lastUpdated,
    lotOverrides: {},
    notifications,
    payments,
    refreshCounts: Object.fromEntries(parkingLots.map((lot) => [lot.id, 0])),
    spotsByLot,
    technicalIssues,
    activeSessions,
    auditLogs,
    userBilling,
    userDirectory: initialUserDirectory,
    syncRuns: [
      {
        id: "sync-run-001",
        status: "completed",
        scenario: "live",
        startedAt: initialSyncTime,
        completedAt: initialSyncTime,
        addedCount: 0,
        updatedCount: 0,
        deactivatedCount: 0,
        totalUsers: initialUserDirectory.length,
        summary: "Seed cache loaded",
      },
    ],
    lastUserSync: {
      status: "stale",
      lastSyncAt: initialSyncTime,
      scenario: "live",
      addedCount: 0,
      updatedCount: 0,
      deactivatedCount: 0,
      totalUsers: initialUserDirectory.length,
      summary: "Seed cache loaded",
    },
  };
}
