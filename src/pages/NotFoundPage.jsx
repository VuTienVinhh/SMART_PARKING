import { Link } from "react-router-dom";
import { Button } from "../components/Button";

export function NotFoundPage() {
  return (
    <div className="flex min-h-screen items-center justify-center px-6">
      <div className="surface-card max-w-xl p-10 text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-brand-700">404</p>
        <h1 className="mt-4 font-display text-4xl font-semibold text-slate-900">
          Page not found
        </h1>
        <Link to="/">
          <Button className="mt-6">Return home</Button>
        </Link>
      </div>
    </div>
  );
}
