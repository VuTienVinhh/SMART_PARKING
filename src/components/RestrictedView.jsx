import { ShieldAlert } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "./Button";

export function RestrictedView({ title, description, ctaTo = "/dashboard", ctaLabel = "Back to dashboard" }) {
  return (
    <div className="surface-card flex min-h-[360px] flex-col items-center justify-center gap-5 px-8 text-center">
      <div className="rounded-full bg-slate-100 p-4 text-slate-600">
        <ShieldAlert className="h-8 w-8" />
      </div>
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold text-slate-900">{title}</h1>
        <p className="max-w-xl text-sm text-slate-500">{description}</p>
      </div>
      <Link to={ctaTo}>
        <Button>{ctaLabel}</Button>
      </Link>
    </div>
  );
}
