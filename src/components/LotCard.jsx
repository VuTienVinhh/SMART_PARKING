import { ArrowUpRight, ParkingCircle } from "lucide-react";
import { Link } from "react-router-dom";
import { StatusBadge } from "./StatusBadge";

function LotMetric({ label, value, tone = "text-slate-900" }) {
  return (
    <div className="panel-muted flex min-h-[102px] min-w-0 flex-col items-center justify-center rounded-[20px] border border-slate-200/90 px-3 py-3 text-center">
      <p className="text-xs font-medium leading-4 tracking-[0.04em] text-slate-500">
        {label}
      </p>
      <p className={`mt-2 text-[1.55rem] font-semibold leading-tight tracking-tight ${tone}`}>
        {value}
      </p>
    </div>
  );
}

export function LotCard({ lot, disabled }) {
  return (
    <div
      className={`surface-card flex h-full min-h-[322px] min-w-0 flex-col rounded-[28px] p-5 transition duration-200 hover:-translate-y-0.5 hover:shadow-xl ${
        lot.isCurrentUserLot ? "ring-2 ring-emerald-300 shadow-[0_18px_50px_rgba(16,185,129,0.15)]" : ""
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-brand-700">
            {lot.entrance}
          </p>
          {lot.isCurrentUserLot ? (
            <p className="mt-2 text-xs font-semibold uppercase tracking-[0.16em] text-emerald-700">
              Your vehicle is here
            </p>
          ) : null}
        </div>
        <span className="shrink-0 rounded-[20px] bg-brand-50 p-3 text-brand-900">
          <ParkingCircle className="h-5 w-5" />
        </span>
      </div>

      <div className="mt-4 min-w-0">
        <h3 className="max-w-full whitespace-normal text-[1.45rem] font-semibold leading-[1.2] text-slate-900 [overflow-wrap:normal] [word-break:normal] xl:text-[1.55rem]">
          {lot.name}
        </h3>
        <p className="mt-2.5 min-h-[3rem] max-w-full whitespace-normal text-[15px] leading-6 text-slate-500 [overflow-wrap:normal] [word-break:normal]">
          {lot.accessLabel}
        </p>
      </div>

      <div className="mt-5 grid grid-cols-3 gap-3">
        <LotMetric label="Occupied" value={lot.occupiedSlots} />
        <LotMetric label="Total" value={lot.totalSlots} />
        <LotMetric label="Available" value={lot.availableSlots} tone="text-emerald-700" />
      </div>

      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-5">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge className="max-w-full shrink-0 whitespace-nowrap" status={disabled ? "denied" : lot.status}>
            {disabled ? "Restricted" : lot.statusLabel}
          </StatusBadge>
          {lot.reservedSlots ? (
            <StatusBadge status="reserved">{lot.reservedSlots} Reserved</StatusBadge>
          ) : null}
        </div>
        <Link
          className={`inline-flex min-h-[40px] min-w-[9rem] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-2xl px-4 py-2 text-center text-sm font-semibold leading-5 transition ${
            disabled
              ? "bg-slate-100 text-slate-600 hover:bg-slate-200"
              : "bg-brand-50 text-brand-800 hover:bg-brand-100"
          }`}
          to={`/lots/${lot.id}`}
        >
          {disabled ? "View access" : "Open details"}
          <ArrowUpRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}
