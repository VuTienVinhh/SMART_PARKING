import { formatCurrency } from "../utils/date";

export function FeeRulesCard({ feeRules, title = "Fee rules", className = "" }) {
  return (
    <div className={`surface-card min-w-0 p-5 ${className}`.trim()}>
      <h3 className="text-lg font-semibold text-slate-900">{title}</h3>

      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <div className="panel-muted min-w-0 p-4">
          <p className="text-sm text-slate-500">Student pricing</p>
          <p className="mt-2 break-words text-base font-semibold text-slate-900">{feeRules.student.description}</p>
        </div>
        <div className="panel-muted min-w-0 p-4">
          <p className="text-sm text-slate-500">Staff pricing</p>
          <p className="mt-2 break-words text-base font-semibold text-slate-900">{feeRules.staff.description}</p>
        </div>
        <div className="panel-muted min-w-0 p-4">
          <p className="text-sm text-slate-500">Guest pricing</p>
          <p className="mt-2 break-words text-base font-semibold text-slate-900">{feeRules.guest.description}</p>
        </div>
        <div className="panel-muted min-w-0 p-4">
          <p className="text-sm text-slate-500">Lost ticket penalty</p>
          <p className="mt-2 text-base font-semibold text-slate-900">{formatCurrency(feeRules.lostTicketPenalty)}</p>
        </div>
        <div className="panel-muted min-w-0 p-4">
          <p className="text-sm text-slate-500">Overtime penalty</p>
          <p className="mt-2 text-base font-semibold text-slate-900">{formatCurrency(feeRules.overtimePenalty)}</p>
        </div>
        <div className="panel-muted min-w-0 p-4">
          <p className="text-sm text-slate-500">Technical surcharge</p>
          <p className="mt-2 text-base font-semibold text-slate-900">{formatCurrency(feeRules.technicalAdjustment)}</p>
        </div>
        {"overrideAdjustment" in feeRules ? (
          <div className="panel-muted min-w-0 p-4 md:col-span-2">
            <p className="text-sm text-slate-500">Override adjustment</p>
            <p className="mt-2 text-base font-semibold text-slate-900">{formatCurrency(feeRules.overrideAdjustment)}</p>
          </div>
        ) : null}
      </div>
    </div>
  );
}
