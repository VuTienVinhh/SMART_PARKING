import { Button } from "./Button";

export function EmptyState({ title, description, actionLabel, onAction }) {
  return (
    <div className="surface-card flex flex-col items-center justify-center gap-4 px-8 py-16 text-center">
      <div className="space-y-2">
        <h3 className="text-xl font-semibold text-slate-900">{title}</h3>
        {description ? <p className="max-w-lg text-sm text-slate-500">{description}</p> : null}
      </div>
      {actionLabel ? <Button onClick={onAction}>{actionLabel}</Button> : null}
    </div>
  );
}
