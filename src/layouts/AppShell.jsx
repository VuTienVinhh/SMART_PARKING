import {
  Bell,
  BarChart3,
  CreditCard,
  DoorClosed,
  FileWarning,
  History,
  LayoutDashboard,
  LogOut,
  Map,
  ParkingCircle,
  QrCode,
  Radar,
  RefreshCcw,
  Settings2,
  Ticket,
  Users,
} from "lucide-react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useAppData } from "../context/AppStore";
import { canAccessAdmin, canUseEntryExit, canUseGuestFlow, getRoleLabel } from "../utils/access";
import { Button } from "../components/Button";
import { cn } from "../utils/cn";

const memberNavItems = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/map", label: "Campus Map", icon: Map },
  { to: "/entry-control", label: "Entry Control", icon: DoorClosed },
  { to: "/exit-control", label: "Exit Control", icon: DoorClosed },
  { to: "/history", label: "Parking History", icon: History },
  { to: "/payments", label: "BKPay", icon: CreditCard },
  { to: "/fee-rules", label: "Fee Rules", icon: CreditCard },
  { to: "/notifications", label: "Notifications", icon: Bell },
];

const guestNavItems = [
  { to: "/guest-entry", label: "Guest Entry", icon: Ticket },
  { to: "/guest-exit", label: "Guest Exit", icon: DoorClosed },
  { to: "/guest-payment", label: "Guest Payment", icon: QrCode },
  { to: "/fee-rules", label: "Fee Rules", icon: CreditCard },
  { to: "/ticket-status", label: "Ticket Status", icon: ParkingCircle },
];

const adminNavItems = [
  { to: "/admin", label: "Operator Dashboard", icon: Settings2 },
  { to: "/live-status", label: "Live Status", icon: Radar },
  { to: "/map", label: "Lot Details", icon: Map },
  { to: "/guest-entry", label: "Guest Entry", icon: Ticket },
  { to: "/guest-exit", label: "Guest Exit", icon: DoorClosed },
  { to: "/guest-payment", label: "Guest Payment", icon: QrCode },
  { to: "/fee-rules", label: "Fee Rules", icon: CreditCard },
  { to: "/technical-issues", label: "Technical Issues", icon: FileWarning },
  { to: "/sensor-issues", label: "Sensor Issues", icon: Bell },
  { to: "/user-sync", label: "User Sync", icon: RefreshCcw },
  { to: "/user-roles", label: "User Roles", icon: Users },
  { to: "/revenue-reports", label: "Revenue Reports", icon: BarChart3 },
  { to: "/audit-log", label: "Audit Log", icon: History },
];

export function AppShell() {
  const { currentUser, logout } = useAuth();
  const { totalSystemStats } = useAppData();
  const location = useLocation();
  const showAdmin = canAccessAdmin(currentUser);
  const showMember = canUseEntryExit(currentUser) && !showAdmin;
  const showGuest = canUseGuestFlow(currentUser) && currentUser?.role === "guest";
  const homePath = showAdmin ? "/admin" : showGuest ? "/guest-entry" : "/dashboard";

  return (
    <div className="min-h-screen bg-slate-100">
      <div className="mx-auto flex min-h-screen max-w-[1680px] gap-6 p-4 lg:p-6">
        <aside className="hidden w-[21rem] flex-col rounded-[32px] bg-brand-950 px-6 py-7 text-white shadow-soft xl:w-80 lg:flex">
          <Link to={homePath} className="flex items-center gap-3">
            <div className="rounded-2xl bg-white/10 p-3">
              <LayoutDashboard className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <p className="font-display text-lg font-semibold">IoT-SPMS</p>
              <p className="text-sm text-white/70">HCMUT Parking</p>
            </div>
          </Link>

          <div className="mt-8 rounded-3xl border border-white/10 bg-white/5 p-5">
            <p className="text-xs uppercase tracking-[0.24em] text-white/55">Active Profile</p>
            <p className="mt-3 break-words text-xl font-semibold">{currentUser?.name}</p>
            <p className="mt-1 text-sm text-white/65">
              {getRoleLabel(currentUser?.role)} / {currentUser?.code}
            </p>
          </div>

          <nav className="mt-8 space-y-2">
            {showMember
              ? memberNavItems.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) =>
                      cn(
                        "flex min-w-0 items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium transition hover:bg-white/10",
                        isActive ? "bg-white/14 text-white" : "text-white/75",
                      )
                    }
                  >
                    <item.icon className="h-5 w-5 shrink-0" />
                    <span className="min-w-0 break-words leading-5">{item.label}</span>
                  </NavLink>
                ))
              : null}

            {showGuest
              ? guestNavItems.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) =>
                      cn(
                        "flex min-w-0 items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium transition hover:bg-white/10",
                        isActive ? "bg-white/14 text-white" : "text-white/75",
                      )
                    }
                  >
                    <item.icon className="h-5 w-5 shrink-0" />
                    <span className="min-w-0 break-words leading-5">{item.label}</span>
                  </NavLink>
                ))
              : null}

            {showAdmin ? (
              <>
                <p className="px-4 pt-4 text-xs font-semibold uppercase tracking-[0.24em] text-white/45">
                  Operations
                </p>
                {adminNavItems.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) =>
                      cn(
                        "flex min-w-0 items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium transition hover:bg-white/10",
                        isActive ? "bg-white/14 text-white" : "text-white/75",
                      )
                    }
                  >
                    <item.icon className="h-5 w-5 shrink-0" />
                    <span className="min-w-0 break-words leading-5">{item.label}</span>
                  </NavLink>
                ))}
              </>
            ) : null}
          </nav>

          <div className="mt-auto rounded-3xl border border-sky-300/15 bg-gradient-to-br from-sky-400/15 to-brand-500/10 p-5">
            <p className="text-xs uppercase tracking-[0.24em] text-white/55">Live Campus Status</p>
            <h3 className="mt-3 text-lg font-semibold">
              {totalSystemStats.occupied} / {totalSystemStats.total} slots occupied
            </h3>
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <header className="surface-card mb-6 flex flex-col gap-4 px-5 py-4 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="text-sm font-semibold text-brand-700">
                {location.pathname === "/dashboard" ? "Dashboard" : "IoT-SPMS"}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div className="hidden max-w-full break-all rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2 text-sm leading-5 text-slate-500 sm:block">
                {currentUser?.email}
              </div>
              <Button variant="secondary" onClick={logout}>
                <LogOut className="h-4 w-4" />
                Logout
              </Button>
            </div>
          </header>

          <Outlet />
        </div>
      </div>
    </div>
  );
}

