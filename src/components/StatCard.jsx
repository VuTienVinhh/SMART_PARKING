import { cn } from "../utils/cn";

export function StatCard({ icon: Icon, label, value, hint, accent = "bg-brand-50", className }) {
  return (
    <div className={cn("surface-card min-w-0 p-4", className)}>
      <div className="flex min-w-0 flex-wrap items-start justify-between gap-3 sm:flex-nowrap">
        <div className="min-w-0 flex-1">
          <p className="text-sm leading-5 text-slate-500">{label}</p>
          <p className="mt-2 break-words text-[1.55rem] font-semibold leading-tight text-slate-900 sm:text-[1.75rem]">
            {value}
          </p>
          {hint ? <p className="mt-1.5 text-sm leading-5 text-slate-500">{hint}</p> : null}
        </div>
        {Icon ? (
          <span className={cn("inline-flex shrink-0 rounded-2xl p-2.5 text-brand-900", accent)}>
            <Icon className="h-[18px] w-[18px]" />
          </span>
        ) : null}
      </div>
    </div>
  );
}
