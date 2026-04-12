import { formatCurrency, formatDateTime } from "../utils/date";
import { normalizeFeeData } from "../utils/fees";

export function FeeBreakdownCard({
  title = "Fee breakdown",
  data,
  className = "",
}) {
  const breakdown = normalizeFeeData(data);

  return (
    <div className={`surface-card min-w-0 p-5 ${className}`.trim()}>
      <h3 className="text-lg font-semibold text-slate-900">{title}</h3>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="panel-muted min-w-0 p-4">
          <p className="text-sm text-slate-500">Check-in</p>
          <p className="mt-2 break-words text-base font-semibold text-slate-900">
            {breakdown.checkInTime ? formatDateTime(breakdown.checkInTime) : "-"}
          </p>
        </div>
        <div className="panel-muted min-w-0 p-4">
          <p className="text-sm text-slate-500">Check-out</p>
          <p className="mt-2 break-words text-base font-semibold text-slate-900">
            {breakdown.checkOutTime ? formatDateTime(breakdown.checkOutTime) : "-"}
          </p>
        </div>
        <div className="panel-muted min-w-0 p-4">
          <p className="text-sm text-slate-500">Duration</p>
          <p className="mt-2 text-base font-semibold text-slate-900">{breakdown.duration}</p>
        </div>
        <div className="panel-muted min-w-0 p-4">
          <p className="text-sm text-slate-500">Formula</p>
          <p className="mt-2 break-words text-base font-semibold text-slate-900">{breakdown.formula}</p>
        </div>
      </div>

      <div className="mt-4 space-y-3">
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
          <span className="text-slate-600">Base fee</span>
          <span className="font-semibold text-slate-900">{formatCurrency(breakdown.baseFee)}</span>
        </div>
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
          <span className="text-slate-600">Extra fee</span>
          <span className="font-semibold text-slate-900">{formatCurrency(breakdown.extraFee)}</span>
        </div>
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
          <span className="text-slate-600">Penalty</span>
          <span className="font-semibold text-slate-900">{formatCurrency(breakdown.penaltyFee)}</span>
        </div>
        {breakdown.adjustmentFee ? (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
            <span className="text-slate-600">Adjustment</span>
            <span className="font-semibold text-slate-900">{formatCurrency(breakdown.adjustmentFee)}</span>
          </div>
        ) : null}

        {breakdown.lineItems.length ? (
          <div className="rounded-2xl border border-slate-200 bg-white px-4 py-4">
            <div className="space-y-2">
              {breakdown.lineItems.map((item, index) => (
                <div key={`${item.label}-${index}`} className="flex items-center justify-between gap-3 text-sm">
                  <span className="text-slate-600">{item.label}</span>
                  <span className="font-semibold text-slate-900">{formatCurrency(item.amount)}</span>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        <div className="flex items-center justify-between gap-3 rounded-2xl bg-brand-950 px-4 py-4 text-sm text-white">
          <span>Final total</span>
          <span className="text-lg font-semibold">{formatCurrency(breakdown.finalTotal)}</span>
        </div>
      </div>
    </div>
  );
}
