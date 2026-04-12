import {
  Activity,
  Bell,
  CreditCard,
  Map,
  ParkingCircle,
  ShieldCheck,
} from "lucide-react";
import { Link } from "react-router-dom";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { LotCard } from "../components/LotCard";
import { PageHeader } from "../components/PageHeader";
import { StatCard } from "../components/StatCard";
import { StatusBadge } from "../components/StatusBadge";
import { useAppData } from "../context/AppStore";
import { useAuth } from "../context/AuthContext";
import { canAccessAdmin, canAccessLot } from "../utils/access";

export function DashboardPage() {
  const { parkingLots, totalSystemStats } = useAppData();
  const { currentUser } = useAuth();
  const pieData = [
    { name: "Occupied", value: totalSystemStats.occupied, fill: "#0b1f4f" },
    { name: "Available", value: totalSystemStats.available, fill: "#93c5fd" },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Dashboard"
        title="Parking overview"
        actions={
          <>
            <Link
              to="/map"
              className="inline-flex min-h-[40px] flex-wrap items-center gap-2 rounded-2xl bg-brand-900 px-4 py-2 text-center text-sm font-semibold leading-5 text-white"
            >
              <Map className="h-4 w-4" />
              View Map
            </Link>
            <Link
              to="/payments"
              className="inline-flex min-h-[40px] flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2 text-center text-sm font-semibold leading-5 text-slate-700"
            >
              <CreditCard className="h-4 w-4" />
              BKPay
            </Link>
          </>
        }
      />

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={ParkingCircle}
          label="System Occupancy"
          value={`${totalSystemStats.occupied} / ${totalSystemStats.total}`}
        />
        <StatCard
          icon={Activity}
          label="Live Sensor Coverage"
          value="328 / 350"
          accent="bg-emerald-50"
        />
        <StatCard
          icon={Bell}
          label="Priority Alerts"
          value="5"
          accent="bg-amber-50"
        />
        <StatCard
          icon={ShieldCheck}
          label="Current Access Role"
          value={currentUser.role.toUpperCase()}
          accent="bg-sky-50"
        />
      </div>

      <div className="grid gap-3 xl:grid-cols-[1.4fr_0.95fr]">
        <div className="space-y-3">
          <div className="surface-card p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-slate-900">Quick actions</h2>
            </div>

            <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
              <Link to="/map" className="panel-muted min-w-0 p-3.5 transition hover:border-brand-200 hover:bg-brand-50/60">
                <div className="flex items-center gap-3">
                  <Map className="h-5 w-5 text-brand-800" />
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900">View Map</p>
                  </div>
                </div>
              </Link>
              <Link to="/payments" className="panel-muted min-w-0 p-3.5 transition hover:border-brand-200 hover:bg-brand-50/60">
                <div className="flex items-center gap-3">
                  <CreditCard className="h-5 w-5 text-brand-800" />
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900">BKPay</p>
                  </div>
                </div>
              </Link>
              <Link to="/history" className="panel-muted min-w-0 p-3.5 transition hover:border-brand-200 hover:bg-brand-50/60">
                <div className="flex items-center gap-3">
                  <ParkingCircle className="h-5 w-5 text-brand-800" />
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900">Parking History</p>
                  </div>
                </div>
              </Link>
              <Link
                to={canAccessAdmin(currentUser) ? "/admin" : "/notifications"}
                className="panel-muted min-w-0 p-3.5 transition hover:border-brand-200 hover:bg-brand-50/60"
              >
                <div className="flex items-center gap-3">
                  <Bell className="h-5 w-5 text-brand-800" />
                  <div className="min-w-0">
                    <p className="break-words font-semibold text-slate-900">
                      {canAccessAdmin(currentUser) ? "Operator Dashboard" : "Notifications"}
                    </p>
                  </div>
                </div>
              </Link>
            </div>
          </div>

          <div className="surface-card p-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-slate-900">Parking lots</h2>
              <StatusBadge status="available">Current</StatusBadge>
            </div>

            <div className="mt-4 grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(19rem,1fr))]">
              {parkingLots.map((lot) => (
                <LotCard
                  key={lot.id}
                  lot={lot}
                  disabled={!canAccessLot(currentUser, lot)}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="grid gap-3 xl:grid-rows-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="surface-card p-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-slate-900">Occupancy mix</h2>
              <StatusBadge status="limited">{totalSystemStats.available} open</StatusBadge>
            </div>
            <div className="mt-3 h-56">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="value"
                    innerRadius={54}
                    outerRadius={82}
                    paddingAngle={4}
                  />
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="surface-card p-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-slate-900">Available slots</h2>
              <StatusBadge status="available">By lot</StatusBadge>
            </div>
            <div className="mt-3 h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={parkingLots}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="availableSlots" fill="#2563eb" radius={[10, 10, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
