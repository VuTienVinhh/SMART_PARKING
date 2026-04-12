export const mockUsers = {
  student: {
    id: "u-student-01",
    name: "Nguyen Minh Anh",
    role: "student",
    code: "2112345",
    email: "minh.anh@hcmut.edu.vn",
    avatarInitials: "MA",
  },
  guest: {
    id: "u-guest-01",
    name: "Tran Bao Ngoc",
    role: "guest",
    code: "GUEST-26",
    email: "guest@iotspms.vn",
    avatarInitials: "BN",
  },
  staff: {
    id: "u-staff-01",
    name: "Le Quoc Huy",
    role: "staff",
    code: "STAFF-102",
    email: "quoc.huy@hcmut.edu.vn",
    avatarInitials: "QH",
  },
  admin: {
    id: "u-admin-01",
    name: "Pham Thi Lan",
    role: "admin",
    code: "ADMIN-01",
    email: "lan.admin@hcmut.edu.vn",
    avatarInitials: "PL",
  },
};

export const mockMemberCards = [
  {
    id: "card-member-01",
    cardId: "CARD-2112345",
    userId: "u-student-01",
    name: "Nguyen Minh Anh",
    role: "student",
    vehiclePlate: "59A2-123.45",
    status: "Active",
  },
  {
    id: "card-member-02",
    cardId: "CARD-STAFF-102",
    userId: "u-staff-01",
    name: "Le Quoc Huy",
    role: "staff",
    vehiclePlate: "59C1-345.67",
    status: "Active",
  },
  {
    id: "card-member-03",
    cardId: "CARD-ADMIN-01",
    userId: "u-admin-01",
    name: "Pham Thi Lan",
    role: "admin",
    vehiclePlate: "51A-000.19",
    status: "Active",
  },
];

export const parkingLots = [
  {
    id: "p1",
    name: "Parking Lot 1",
    allowedRoles: ["student", "staff", "guest", "admin"],
    accessLabel: "Students, Staff and Guests",
    totalSlots: 100,
    occupiedSlots: 45,
    availableSlots: 55,
    status: "available",
    statusLabel: "Available",
    spotPrefix: "A",
    entrance: "Entrance 1",
    locationHint: "Behind B4 near Ly Thuong Kiet Street",
    mapPosition: {
      bubble: { x: 235, y: 285 },
    },
    sensorSummary: {
      status: "Online",
      activeCount: 94,
      totalCount: 100,
      lastUpdated: "2026-04-11T09:15:00+07:00",
      summary: "Edge sensors reporting stable occupancy scan.",
    },
  },
  {
    id: "p2",
    name: "Parking Lot 2",
    allowedRoles: ["staff", "admin"],
    accessLabel: "Staff Only",
    totalSlots: 50,
    occupiedSlots: 48,
    availableSlots: 2,
    status: "limited",
    statusLabel: "Limited",
    spotPrefix: "B",
    entrance: "Entrance 2",
    locationHint: "Lower central-right zone beside A3",
    mapPosition: {
      bubble: { x: 740, y: 560 },
    },
    sensorSummary: {
      status: "Warning",
      activeCount: 46,
      totalCount: 50,
      lastUpdated: "2026-04-11T09:12:00+07:00",
      summary: "Two gate sensors delayed, occupancy count remains synchronized.",
    },
  },
  {
    id: "p3",
    name: "Parking Lot 3",
    allowedRoles: ["student", "staff", "guest", "admin"],
    accessLabel: "Students, Staff and Guests",
    totalSlots: 200,
    occupiedSlots: 98,
    availableSlots: 102,
    status: "available",
    statusLabel: "Available",
    spotPrefix: "C",
    entrance: "Entrance 3",
    locationHint: "Right-center gap between Building 7 and C2",
    mapPosition: {
      bubble: { x: 915, y: 360 },
    },
    sensorSummary: {
      status: "Online",
      activeCount: 188,
      totalCount: 200,
      lastUpdated: "2026-04-11T09:18:00+07:00",
      summary: "Primary IoT corridor is fully operational with low latency.",
    },
  },
];

export const parkingLotsById = Object.fromEntries(
  parkingLots.map((lot) => [lot.id, lot]),
);

export const totalSystemStats = {
  occupied: 191,
  total: 350,
  available: 159,
};

export const mockNotifications = [
  {
    id: "n1",
    type: "capacity",
    title: "Parking Lot 2 is near full capacity",
    message: "Only 2 staff-only slots remain available around Entrance 2.",
    isRead: false,
    createdAt: "2026-04-11T08:55:00+07:00",
    targetRole: "all",
  },
  {
    id: "n2",
    type: "payment",
    title: "BKPay payment reminder",
    message: "Complete payment for session SPMS-2026-0411 before leaving campus.",
    isRead: false,
    createdAt: "2026-04-11T08:30:00+07:00",
    targetRole: "student",
  },
  {
    id: "n3",
    type: "sensor",
    title: "Sensor delay detected at Parking Lot 2",
    message: "Two occupancy sensors returned delayed packets; fallback estimate enabled.",
    isRead: true,
    createdAt: "2026-04-11T08:05:00+07:00",
    targetRole: "admin",
  },
  {
    id: "n4",
    type: "access",
    title: "Access denied attempt logged",
    message: "A student account attempted to open the staff-only lot view.",
    isRead: true,
    createdAt: "2026-04-10T16:42:00+07:00",
    targetRole: "admin",
  },
];

export const mockHistory = [
  {
    sessionId: "SPMS-2026-0408-01",
    userId: "u-student-01",
    userName: "Nguyen Minh Anh",
    role: "student",
    lotId: "p3",
    entryTime: "2026-04-08T07:20:00+07:00",
    exitTime: "2026-04-08T11:45:00+07:00",
    duration: "4h 25m",
    fee: 12000,
    vehiclePlate: "59A2-123.45",
    paymentStatus: "Paid",
  },
  {
    sessionId: "SPMS-2026-0409-04",
    userId: "u-guest-01",
    userName: "Tran Bao Ngoc",
    role: "guest",
    lotId: "p1",
    entryTime: "2026-04-09T09:15:00+07:00",
    exitTime: "2026-04-09T13:10:00+07:00",
    duration: "3h 55m",
    fee: 18000,
    vehiclePlate: "51G-778.90",
    paymentStatus: "Paid",
  },
  {
    sessionId: "SPMS-2026-0410-02",
    userId: "u-staff-01",
    userName: "Le Quoc Huy",
    role: "staff",
    lotId: "p2",
    entryTime: "2026-04-10T06:55:00+07:00",
    exitTime: "2026-04-10T17:08:00+07:00",
    duration: "10h 13m",
    fee: 0,
    vehiclePlate: "59C1-345.67",
    paymentStatus: "Exempt",
  },
  {
    sessionId: "SPMS-2026-0410-09",
    userId: "u-admin-01",
    userName: "Pham Thi Lan",
    role: "admin",
    lotId: "p2",
    entryTime: "2026-04-10T08:00:00+07:00",
    exitTime: "2026-04-10T12:00:00+07:00",
    duration: "4h 0m",
    fee: 0,
    vehiclePlate: "51A-000.19",
    paymentStatus: "Internal",
  },
  {
    sessionId: "SPMS-2026-0411-01",
    userId: "u-student-01",
    userName: "Nguyen Minh Anh",
    role: "student",
    lotId: "p1",
    entryTime: "2026-04-11T06:35:00+07:00",
    exitTime: "2026-04-11T08:20:00+07:00",
    duration: "1h 45m",
    fee: 7000,
    vehiclePlate: "59A2-123.45",
    paymentStatus: "Pending",
  },
];

export const mockAuditLogs = [
  {
    id: "a1",
    user: "Nguyen Minh Anh",
    role: "Student",
    action: "Lot access attempt",
    targetLot: "Parking Lot 2",
    result: "Denied",
    timestamp: "2026-04-11T08:58:00+07:00",
  },
  {
    id: "a2",
    user: "Pham Thi Lan",
    role: "Admin",
    action: "Sensor override check",
    targetLot: "Parking Lot 2",
    result: "Logged",
    timestamp: "2026-04-11T08:36:00+07:00",
  },
  {
    id: "a3",
    user: "Le Quoc Huy",
    role: "Staff",
    action: "Entry gate validated",
    targetLot: "Parking Lot 2",
    result: "Approved",
    timestamp: "2026-04-11T07:04:00+07:00",
  },
];

export const mockRevenue = [
  { name: "Mon", revenue: 1_200_000 },
  { name: "Tue", revenue: 1_480_000 },
  { name: "Wed", revenue: 1_350_000 },
  { name: "Thu", revenue: 1_680_000 },
  { name: "Fri", revenue: 1_760_000 },
];

export const mockUsersTable = [
  { name: "Nguyen Minh Anh", role: "Student", lot: "Parking Lot 3", status: "Active" },
  { name: "Tran Bao Ngoc", role: "Guest", lot: "Parking Lot 1", status: "Visitor" },
  { name: "Le Quoc Huy", role: "Staff", lot: "Parking Lot 2", status: "Staff Permit" },
  { name: "Pham Thi Lan", role: "Admin", lot: "Parking Lot 2", status: "Operator" },
];

export const mockActiveSessions = [];

export const mockGuestTickets = [];

export const mockGuestPayments = [];

export const mockGateExceptions = [];

export const mockBarrierStates = {
  "entry-main": { gateId: "entry-main", status: "closed" },
  "exit-main": { gateId: "exit-main", status: "closed" },
  "guest-entry": { gateId: "guest-entry", status: "closed" },
  "guest-exit": { gateId: "guest-exit", status: "closed" },
  "manual-gate": { gateId: "manual-gate", status: "closed" },
};

export const mockUserBilling = {
  "u-student-01": {
    userId: "u-student-01",
    userName: "Nguyen Minh Anh",
    totalDue: 7000,
    updatedAt: "2026-04-11T08:20:00+07:00",
  },
  "u-staff-01": {
    userId: "u-staff-01",
    userName: "Le Quoc Huy",
    totalDue: 0,
    updatedAt: "2026-04-10T17:08:00+07:00",
  },
};

