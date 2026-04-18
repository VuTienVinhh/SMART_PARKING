import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Button } from "../components/Button";
import { EmptyState } from "../components/EmptyState";
import { PageHeader } from "../components/PageHeader";
import { StatusBadge } from "../components/StatusBadge";
import { useAppData } from "../context/AppStore";
import { downloadCsvFile } from "../utils/export";
import { formatCurrency, formatDateTime } from "../utils/date";

function matchesDateRange(value, startDate, endDate) {
  const currentTime = new Date(value).getTime();
  if (Number.isNaN(currentTime)) {
    return false;
  }

  if (startDate) {
    const startTime = new Date(`${startDate}T00:00:00`).getTime();
    if (currentTime < startTime) {
      return false;
    }
  }

  if (endDate) {
    const endTime = new Date(`${endDate}T23:59:59`).getTime();
    if (currentTime > endTime) {
      return false;
    }
  }

  return true;
}

export function RevenueReportsPage() {
  const { createCsvExport, getRevenueTransactions, parkingLots } = useAppData();
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [methodFilter, setMethodFilter] = useState("all");
  const [lotFilter, setLotFilter] = useState("all");

  const transactions = useMemo(() => getRevenueTransactions(), [getRevenueTransactions]);
  const paymentMethods = useMemo(
    () => Array.from(new Set(transactions.map((item) => item.paymentMethod).filter(Boolean))),
    [transactions],
  );
  const paymentSources = useMemo(
    () => Array.from(new Set(transactions.map((item) => item.paymentSource).filter(Boolean))),
    [transactions],
  );

  const filteredTransactions = useMemo(
    () =>
      transactions.filter((item) => {
        const matchesRole = roleFilter === "all" || item.role === roleFilter;
        const matchesSource = sourceFilter === "all" || item.paymentSource === sourceFilter;
        const matchesMethod = methodFilter === "all" || item.paymentMethod === methodFilter;
        const matchesLot = lotFilter === "all" || item.lotId === lotFilter;
        return (
          matchesRole &&
          matchesSource &&
          matchesMethod &&
          matchesLot &&
          matchesDateRange(item.createdAt, startDate, endDate)
        );
      }),
    [endDate, lotFilter, methodFilter, roleFilter, sourceFilter, startDate, transactions],
  );

  const summary = useMemo(
    () =>
      filteredTransactions.reduce(
        (totals, item) => {
          const amount = Number(item.amount ?? 0);
          totals.totalRevenue += amount;
          totals.totalTransactions += 1;
          if (item.paymentStatus === "Paid") {
            totals.paidRevenue += amount;
          } else if (item.paymentStatus === "Pending" || item.paymentStatus === "Awaiting payment") {
            totals.pendingRevenue += amount;
          }
          if (item.role === "guest") {
            totals.guestRevenue += amount;
          } else {
            totals.memberRevenue += amount;
          }
          return totals;
        },
        {
          totalRevenue: 0,
          paidRevenue: 0,
          pendingRevenue: 0,
          guestRevenue: 0,
          memberRevenue: 0,
          totalTransactions: 0,
        },
      ),
    [filteredTransactions],
  );

  const chartByLot = useMemo(
    () =>
      parkingLots.map((lot) => {
        const lotTransactions = filteredTransactions.filter((item) => item.lotId === lot.id);
        return {
          name: lot.name.replace("Parking ", ""),
          paid: lotTransactions
            .filter((item) => item.paymentStatus === "Paid")
            .reduce((sum, item) => sum + Number(item.amount ?? 0), 0),
          pending: lotTransactions
            .filter((item) => item.paymentStatus !== "Paid")
            .reduce((sum, item) => sum + Number(item.amount ?? 0), 0),
        };
      }),
    [filteredTransactions, parkingLots],
  );

  const chartByRole = useMemo(() => {
    const base = [
      { role: "Student", value: 0 },
      { role: "Staff", value: 0 },
      { role: "Guest", value: 0 },
      { role: "Admin", value: 0 },
    ];

    filteredTransactions.forEach((item) => {
      const target = base.find(
        (entry) => entry.role.toLowerCase() === item.role?.toLowerCase(),
      );
      if (target) {
        target.value += Number(item.amount ?? 0);
      }
    });

    return base;
  }, [filteredTransactions]);

  function handleExport() {
    const rows = [
      [
        "Session ID",
        "Date",
        "User",
        "Role",
        "Parking Lot",
        "Vehicle Plate",
        "Payment Source",
        "Payment Method",
        "Payment Status",
        "Pricing Mode",
        "Amount",
        "Base Fee",
        "Extra Fee",
        "Penalty",
        "Adjustment",
        "Formula",
      ],
      ...filteredTransactions.map((item) => [
        item.sessionId,
        item.createdAt,
        item.userName,
        item.role,
        item.lotName,
        item.vehiclePlate || "-",
        item.paymentSource,
        item.paymentMethod,
        item.paymentStatus,
        item.pricingMode,
        item.amount,
        item.baseFee,
        item.extraFee,
        item.penaltyFee,
        item.adjustmentFee,
        item.formula,
      ]),
    ];

    const result = createCsvExport({
      filename: `revenue-report-${new Date().toISOString().slice(0, 10)}.csv`,
      rows,
      auditAction: "Revenue report exported",
      summary: `${filteredTransactions.length} transactions exported`,
    });

    if (result.ok) {
      downloadCsvFile(result.filename, result.csv);
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Revenue Reports"
        title="Revenue reports"
        actions={
          <Button onClick={handleExport} disabled={!filteredTransactions.length}>
            Export CSV
          </Button>
        }
      />

      <div className="surface-card p-4">
        <div className="grid gap-3 xl:grid-cols-5">
          <input
            type="date"
            value={startDate}
            onChange={(event) => setStartDate(event.target.value)}
            className="rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-brand-400"
          />
          <input
            type="date"
            value={endDate}
            onChange={(event) => setEndDate(event.target.value)}
            className="rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-brand-400"
          />
          <select
            value={roleFilter}
            onChange={(event) => setRoleFilter(event.target.value)}
            className="rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-brand-400"
          >
            <option value="all">All roles</option>
            <option value="student">Student</option>
            <option value="staff">Staff</option>
            <option value="guest">Guest</option>
            <option value="admin">Admin</option>
          </select>
          <select
            value={sourceFilter}
            onChange={(event) => setSourceFilter(event.target.value)}
            className="rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-brand-400"
          >
            <option value="all">All sources</option>
            {paymentSources.map((source) => (
              <option key={source} value={source}>
                {source}
              </option>
            ))}
          </select>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-2">
            <select
              value={methodFilter}
              onChange={(event) => setMethodFilter(event.target.value)}
              className="rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-brand-400"
            >
              <option value="all">All methods</option>
              {paymentMethods.map((method) => (
                <option key={method} value={method}>
                  {method}
                </option>
              ))}
            </select>
            <select
              value={lotFilter}
              onChange={(event) => setLotFilter(event.target.value)}
              className="rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-brand-400"
            >
              <option value="all">All lots</option>
              {parkingLots.map((lot) => (
                <option key={lot.id} value={lot.id}>
                  {lot.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        <div className="surface-card p-4">
          <p className="text-sm text-slate-500">Total revenue</p>
          <p className="mt-2 text-2xl font-semibold text-slate-900">{formatCurrency(summary.totalRevenue)}</p>
        </div>
        <div className="surface-card p-4">
          <p className="text-sm text-slate-500">Paid revenue</p>
          <p className="mt-2 text-2xl font-semibold text-emerald-700">{formatCurrency(summary.paidRevenue)}</p>
        </div>
        <div className="surface-card p-4">
          <p className="text-sm text-slate-500">Pending revenue</p>
          <p className="mt-2 text-2xl font-semibold text-amber-700">{formatCurrency(summary.pendingRevenue)}</p>
        </div>
        <div className="surface-card p-4">
          <p className="text-sm text-slate-500">Guest revenue</p>
          <p className="mt-2 text-2xl font-semibold text-slate-900">{formatCurrency(summary.guestRevenue)}</p>
        </div>
        <div className="surface-card p-4">
          <p className="text-sm text-slate-500">Member revenue</p>
          <p className="mt-2 text-2xl font-semibold text-slate-900">{formatCurrency(summary.memberRevenue)}</p>
        </div>
        <div className="surface-card p-4">
          <p className="text-sm text-slate-500">Transactions</p>
          <p className="mt-2 text-2xl font-semibold text-slate-900">{summary.totalTransactions}</p>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <div className="surface-card p-4">
          <h2 className="text-lg font-semibold text-slate-900">Revenue by lot</h2>
          <div className="mt-4 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartByLot}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip formatter={(value) => formatCurrency(value)} />
                <Legend />
                <Bar dataKey="paid" fill="#0b1f4f" radius={[8, 8, 0, 0]} />
                <Bar dataKey="pending" fill="#f59e0b" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="surface-card p-4">
          <h2 className="text-lg font-semibold text-slate-900">Revenue by role</h2>
          <div className="mt-4 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartByRole}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="role" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip formatter={(value) => formatCurrency(value)} />
                <Bar dataKey="value" fill="#2563eb" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="surface-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-slate-900">Transactions</h2>
          <StatusBadge status="manual">{filteredTransactions.length} rows</StatusBadge>
        </div>

        {filteredTransactions.length ? (
          <div className="mt-4 overflow-auto">
            <table className="min-w-[1120px] text-left text-sm">
              <thead className="text-slate-500">
                <tr>
                  <th className="pb-4 pr-6 font-medium">Time</th>
                  <th className="pb-4 pr-6 font-medium">Session</th>
                  <th className="pb-4 pr-6 font-medium">User</th>
                  <th className="pb-4 pr-6 font-medium">Lot</th>
                  <th className="pb-4 pr-6 font-medium">Source</th>
                  <th className="pb-4 pr-6 font-medium">Method</th>
                  <th className="pb-4 pr-6 font-medium">Status</th>
                  <th className="pb-4 pr-6 font-medium">Pricing</th>
                  <th className="pb-4 text-right font-medium">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredTransactions.map((item) => (
                  <tr key={`${item.sessionId}-${item.createdAt}`}>
                    <td className="py-3 pr-6 whitespace-nowrap">{formatDateTime(item.createdAt)}</td>
                    <td className="py-3 pr-6 whitespace-nowrap">{item.sessionId}</td>
                    <td className="py-3 pr-6">
                      <div>
                        <p className="font-semibold text-slate-900">{item.userName}</p>
                        <p className="text-slate-500">{item.role}</p>
                      </div>
                    </td>
                    <td className="py-3 pr-6">{item.lotName}</td>
                    <td className="py-3 pr-6">{item.paymentSource}</td>
                    <td className="py-3 pr-6">{item.paymentMethod}</td>
                    <td className="py-3 pr-6">
                      <StatusBadge
                        status={
                          item.paymentStatus === "Paid"
                            ? "available"
                            : item.paymentStatus === "Pending" || item.paymentStatus === "Awaiting payment"
                              ? "limited"
                              : "denied"
                        }
                      >
                        {item.paymentStatus}
                      </StatusBadge>
                    </td>
                    <td className="py-3 pr-6">{item.pricingMode}</td>
                    <td className="py-3 text-right font-semibold text-slate-900">
                      {formatCurrency(item.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="mt-4">
            <EmptyState title="No transactions found" />
          </div>
        )}
      </div>
    </div>
  );
}
