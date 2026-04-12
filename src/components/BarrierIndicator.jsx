import { cn } from "../utils/cn";

const tones = {
  closed: "border-slate-300 bg-slate-100 text-slate-700",
  opening: "border-sky-200 bg-sky-50 text-sky-700",
  open: "border-emerald-200 bg-emerald-50 text-emerald-700",
};

export function BarrierIndicator({ label = "Barrier", status = "closed" }) {
  return (
    <div className={cn("rounded-3xl border px-4 py-4", tones[status] ?? tones.closed)}>
      <p className="text-xs font-semibold uppercase tracking-[0.2em]">{label}</p>
      <p className="mt-2 text-xl font-semibold capitalize">{status}</p>
    </div>
  );
}
