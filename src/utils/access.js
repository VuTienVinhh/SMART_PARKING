export function canAccessLot(user, lot) {
  if (!user || !lot) {
    return false;
  }

  if (user.role === "admin") {
    return true;
  }

  if (user.role === "guest") {
    return false;
  }

  if (user.role === "staff") {
    return ["p1", "p2", "p3"].includes(lot.id);
  }

  if (user.role === "student") {
    return ["p1", "p3"].includes(lot.id);
  }

  return false;
}

export function canAccessAdmin(user) {
  return user?.role === "admin";
}

export function canUsePayment(user) {
  return Boolean(user && user.role !== "guest");
}

export function canUseEntryExit(user) {
  return ["student", "staff", "admin"].includes(user?.role);
}

export function canUseGuestFlow(user) {
  return ["guest", "admin"].includes(user?.role);
}

export function getRoleLabel(role) {
  const labels = {
    student: "Student",
    guest: "Guest",
    staff: "Staff",
    admin: "Admin",
  };

  return labels[role] ?? role;
}
