import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { EmptyState } from "../components/EmptyState";
import { FeeBreakdownCard } from "../components/FeeBreakdownCard";
import { PageHeader } from "../components/PageHeader";
import { StatusBadge } from "../components/StatusBadge";
import { Button } from "../components/Button";
import { parkingLotsById } from "../data/mockData";
import { useAppData } from "../context/AppStore";
import { downloadCsvFile } from "../utils/export";
import { formatCurrency, formatDate, formatDateTime, formatTime } from "../utils/date";

export function ParkingHistoryPage() {
  const { createCsvExport, getVisibleHistory } = useAppData();
  const location = useLocation();
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [selectedSessionId, setSelectedSessionId] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => setLoading(false), 700);
    return () => clearTimeout(timer);
  }, []);

  const records = getVisibleHistory();

  const filtered = useMemo(
    () =>
      records.filter((record) => {
        const matchesStatus = statusFilter === "all" || record.paymentStatus === statusFilter;
        const haystack = `${record.sessionId} ${parkingLotsById[record.lotId]?.name} ${record.role}`.toLowerCase();
        const matchesQuery = haystack.includes(query.toLowerCase());
        return matchesStatus && matchesQuery;
      }),
    [query, records, statusFilter],
  );
  const selectedRecord = filtered.find((record) => record.sessionId === selectedSessionId) ?? filtered[0] ?? null;

  useEffect(() => {
    if (!selectedRecord && filtered[0]) {
      setSelectedSessionId(filtered[0].sessionId);
    }
  }, [filtered, selectedRecord]);

  function handleExportAll() {
    const exportRows = [
      [
        "Session ID",
        "User",
        "Role",
        "Parking Lot",
        "Spot",
        "Vehicle Plate",
        "Check-in",
        "Check-out",
        "Duration",
        "Base Fee",
        "Extra Fee",
        "Penalty",
        "Adjustment",
        "Final Total",
        "Payment Status",
        "Formula",
        "Pricing Mode",
        "Verified Member",
      ],
      ...filtered.map((record) => [
        record.sessionId,
        record.userName,
        record.role,
        parkingLotsById[record.lotId]?.name ?? record.lotId,
        record.spotLabel || record.spotId || "-",
        record.vehiclePlate || "-",
        record.entryTime,
        record.exitTime,
        record.duration,
        record.baseFee ?? 0,
        record.extraFee ?? 0,
        record.penaltyFee ?? 0,
        record.adjustmentFee ?? 0,
        record.finalTotal ?? record.fee ?? 0,
        record.paymentStatus,
        record.feeFormula ?? "-",
        record.pricingMode ?? record.feeFormula ?? "-",
        record.verifiedMemberName ?? "",
      ]),
    ];
    const result = createCsvExport({
      filename: `parking-history-${new Date().toISOString().slice(0, 10)}.csv`,
      rows: exportRows,
      auditAction: "Parking history exported",
      summary: `${filtered.length} filtered sessions exported`,
    });

    if (result.ok) {
      downloadCsvFile(result.filename, result.csv);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Parking History"
        title="Parking history"
        actions={
          <Button variant="secondary" onClick={handleExportAll} disabled={!filtered.length}>
            Export all
          </Button>
        }
      />

      <div className="surface-card p-6">
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(15rem,18rem)]">
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-brand-400"
            placeholder="Search by session, lot, or role"
          />
          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className="rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-brand-400"
          >
            <option value="all">All payment states</option>
            <option value="Paid">Paid</option>
            <option value="Pending">Pending</option>
            <option value="Failed">Failed</option>
            <option value="Exempt">Exempt</option>
            <option value="Internal">Internal</option>
          </select>
        </div>

        {loading ? (
          <div className="mt-6 grid gap-3">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="animate-pulse rounded-2xl bg-slate-100 px-5 py-7" />
            ))}
          </div>
        ) : filtered.length ? (
          <div className="mt-6 overflow-x-auto pb-1">
            <table className="min-w-[980px] text-left text-sm">
              <thead className="text-slate-500">
                <tr>
                  <th className="pb-4 pr-6 font-medium">Date</th>
                  <th className="pb-4 pr-6 font-medium">Entry</th>
                  <th className="pb-4 pr-6 font-medium">Exit</th>
                  <th className="pb-4 pr-6 font-medium">Parking lot</th>
                  <th className="pb-4 pr-6 font-medium">Role</th>
                  <th className="pb-4 pr-6 font-medium">Fee</th>
                  <th className="pb-4 pr-6 font-medium">Payment status</th>
                  <th className="pb-4 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filtered.map((record) => (
                  <tr
                    key={`${record.sessionId}-${record.entryTime}`}
                    onClick={() => setSelectedSessionId(record.sessionId)}
                    className={
                      location.state?.highlightSessionId === record.sessionId
                        ? "bg-emerald-50/70"
                        : selectedSessionId === record.sessionId
                          ? "bg-slate-50"
                          : "cursor-pointer"
                    }
                  >
                    <td className="py-4 pr-6 whitespace-nowrap">{formatDate(record.entryTime)}</td>
                    <td className="py-4 pr-6 whitespace-nowrap">{formatTime(record.entryTime)}</td>
                    <td className="py-4 pr-6 whitespace-nowrap">{formatTime(record.exitTime)}</td>
                    <td className="py-4 pr-6">{parkingLotsById[record.lotId]?.name}</td>
                    <td className="py-4 pr-6 capitalize whitespace-nowrap">{record.role}</td>
                    <td className="py-4 pr-6 whitespace-nowrap">{formatCurrency(record.fee)}</td>
                    <td className="py-4 pr-6">
                      <StatusBadge
                        status={
                          record.paymentStatus === "Pending"
                            ? "limited"
                            : record.paymentStatus === "Paid"
                              ? "available"
                              : "denied"
                        }
                      >
                        {record.paymentStatus}
                      </StatusBadge>
                    </td>
                    <td className="py-4 text-right">
                      {record.paymentStatus === "Pending" ? (
                        <Link
                          to="/payments"
                          state={{
                            ticket: {
                              sessionId: record.sessionId,
                              userId: record.userId,
                              lotId: record.lotId,
                              date: record.entryTime,
                              amount: record.fee,
                              fullName: record.userName,
                              plateNumber: record.vehiclePlate,
                              paymentStatus: record.paymentStatus,
                              entryTime: record.entryTime,
                              exitTime: record.exitTime,
                              duration: record.duration,
                              role: record.role,
                              baseFee: record.baseFee,
                              extraFee: record.extraFee,
                              penaltyFee: record.penaltyFee,
                              adjustmentFee: record.adjustmentFee,
                              feeLineItems: record.feeLineItems,
                              feeFormula: record.feeFormula,
                            },
                          }}
                          className="inline-flex min-h-[44px] flex-wrap items-center justify-center rounded-2xl bg-brand-900 px-4 py-2.5 text-center text-sm font-semibold leading-5 text-white transition hover:bg-brand-800"
                        >
                          Pay with BKPay
                        </Link>
                      ) : (
                        <span className="text-sm text-slate-400">-</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="mt-6">
            <EmptyState
              title="No parking history found"
            />
          </div>
        )}
      </div>

      {selectedRecord ? (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1.08fr)_minmax(20rem,0.92fr)]">
          <div className="surface-card p-6">
            <h2 className="text-xl font-semibold text-slate-900">Session detail</h2>
            <div className="mt-5 grid gap-3 md:grid-cols-2">
              <div className="panel-muted min-w-0 p-4">
                <p className="text-sm text-slate-500">Session</p>
                <p className="mt-2 break-words text-lg font-semibold text-slate-900">{selectedRecord.sessionId}</p>
              </div>
              <div className="panel-muted min-w-0 p-4">
                <p className="text-sm text-slate-500">User</p>
                <p className="mt-2 break-words text-lg font-semibold text-slate-900">{selectedRecord.userName}</p>
              </div>
              <div className="panel-muted min-w-0 p-4">
                <p className="text-sm text-slate-500">Role</p>
                <p className="mt-2 capitalize text-lg font-semibold text-slate-900">{selectedRecord.role}</p>
              </div>
              <div className="panel-muted min-w-0 p-4">
                <p className="text-sm text-slate-500">Payment status</p>
                <p className="mt-2 text-lg font-semibold text-slate-900">{selectedRecord.paymentStatus}</p>
              </div>
              <div className="panel-muted min-w-0 p-4">
                <p className="text-sm text-slate-500">Lot / Spot</p>
                <p className="mt-2 break-words text-lg font-semibold text-slate-900">
                  {parkingLotsById[selectedRecord.lotId]?.name} / {selectedRecord.spotLabel || selectedRecord.spotId || "-"}
                </p>
              </div>
              <div className="panel-muted min-w-0 p-4">
                <p className="text-sm text-slate-500">Vehicle plate</p>
                <p className="mt-2 break-words text-lg font-semibold text-slate-900">{selectedRecord.vehiclePlate || "-"}</p>
              </div>
              <div className="panel-muted min-w-0 p-4">
                <p className="text-sm text-slate-500">Pricing mode</p>
                <p className="mt-2 break-words text-lg font-semibold text-slate-900">
                  {selectedRecord.pricingMode || selectedRecord.feeFormula || "-"}
                </p>
              </div>
              <div className="panel-muted min-w-0 p-4">
                <p className="text-sm text-slate-500">Verified member</p>
                <p className="mt-2 break-words text-lg font-semibold text-slate-900">
                  {selectedRecord.verifiedMemberName || "-"}
                </p>
              </div>
              <div className="panel-muted min-w-0 p-4">
                <p className="text-sm text-slate-500">Check-in</p>
                <p className="mt-2 text-lg font-semibold text-slate-900">{formatDateTime(selectedRecord.entryTime)}</p>
              </div>
              <div className="panel-muted min-w-0 p-4">
                <p className="text-sm text-slate-500">Check-out</p>
                <p className="mt-2 text-lg font-semibold text-slate-900">{formatDateTime(selectedRecord.exitTime)}</p>
              </div>
            </div>
          </div>

          <FeeBreakdownCard
            data={{
              ...selectedRecord,
              checkInTime: selectedRecord.entryTime,
              checkOutTime: selectedRecord.exitTime,
            }}
          />
        </div>
      ) : null}
    </div>
  );
}
