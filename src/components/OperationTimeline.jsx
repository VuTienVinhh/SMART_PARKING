import { formatTime } from "../utils/date";

export function OperationTimeline({ title = "Action log", items = [] }) {
  return (
    <div className="surface-card min-w-0 p-5">
      <h3 className="text-lg font-semibold text-slate-900">{title}</h3>
      <div className="mt-5 space-y-3">
        {items.length ? (
          items.map((item) => (
            <div key={item.id} className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="font-medium text-slate-900">{item.label}</p>
                <span className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">
                  {formatTime(item.timestamp)}
                </span>
              </div>
              {item.meta ? (
                <p className="mt-2 break-words text-sm text-slate-500">{item.meta}</p>
              ) : null}
            </div>
          ))
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-4 py-10 text-center text-sm text-slate-500">
            No actions yet.
          </div>
        )}
      </div>
    </div>
  );
}
