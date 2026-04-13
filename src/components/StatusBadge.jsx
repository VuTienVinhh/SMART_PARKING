import { cn } from "../utils/cn";

const tones = {
  available: "bg-emerald-100 text-emerald-700 ring-emerald-200",
  limited: "bg-amber-100 text-amber-700 ring-amber-200",
  full: "bg-rose-100 text-rose-700 ring-rose-200",
  occupied: "bg-rose-100 text-rose-700 ring-rose-200",
  pending: "bg-amber-100 text-amber-700 ring-amber-200",
  reserved: "bg-yellow-100 text-yellow-800 ring-yellow-200",
  unavailable: "bg-slate-300 text-slate-700 ring-slate-400",
  online: "bg-emerald-100 text-emerald-700 ring-emerald-200",
  warning: "bg-amber-100 text-amber-700 ring-amber-200",
  offline: "bg-rose-100 text-rose-700 ring-rose-200",
  delayed: "bg-slate-200 text-slate-700 ring-slate-300",
  denied: "bg-slate-200 text-slate-700 ring-slate-300",
  manual: "bg-sky-100 text-sky-700 ring-sky-200",
  fault: "bg-rose-100 text-rose-700 ring-rose-200",
  parked: "bg-emerald-100 text-emerald-800 ring-emerald-200",
};

export function StatusBadge({ status, className, children }) {
  return (
    <span
      className={cn(
        "inline-flex max-w-full min-w-0 items-center justify-center rounded-full px-3.5 py-1.5 text-center text-xs font-semibold leading-4 ring-1",
        tones[status?.toLowerCase()] ?? "bg-slate-100 text-slate-600 ring-slate-200",
        className,
      )}
    >
      {children ?? status}
    </span>
  );
}
