import { useEffect, useState } from "react";
import { AlertTriangle, ArrowRight, ServerCrash } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Button } from "../components/Button";
import { useAuth } from "../context/AuthContext";
import { getRoleLabel } from "../utils/access";

const roles = ["student", "guest", "staff", "admin"];

export function LoginPage() {
  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({
    username: "minh.anh",
    password: "hcmut123",
    role: "student",
  });
  const [status, setStatus] = useState("idle");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (isAuthenticated) {
      navigate("/dashboard", { replace: true });
    }
  }, [isAuthenticated, navigate]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setStatus("loading");
    setMessage("");
    const result = await login(form);

    if (!result.ok) {
      setStatus(result.type);
      setMessage(
        result.type === "service"
          ? "SSO is temporarily unavailable. Try a username without the word 'service'."
          : result.type === "deactivated"
            ? "This account is deactivated."
          : "Invalid credentials. Use password hcmut123.",
      );
      return;
    }

    const nextPath = location.state?.from?.pathname ?? "/dashboard";
    navigate(nextPath, { replace: true });
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-[0.95fr_1.05fr]">
      <div className="hidden bg-brand-950 p-10 text-white lg:flex lg:flex-col lg:justify-between">
        <div>
          <p className="font-display text-xl font-semibold">IoT-SPMS</p>
          <p className="text-sm text-white/60">HCMUT Parking</p>
        </div>
        <div className="max-w-xl">
          <h1 className="mt-5 font-display text-5xl font-semibold leading-tight">
            HCMUT SSO
          </h1>
        </div>
      </div>

      <div className="flex items-center justify-center bg-slate-100 px-6 py-10">
        <div className="surface-card w-full max-w-xl p-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-brand-700">
              Login
            </p>
            <h2 className="mt-3 font-display text-3xl font-semibold text-slate-900">
              Sign in
            </h2>
          </div>

          <form onSubmit={handleSubmit} className="mt-8 space-y-5">
            <label className="block space-y-2">
              <span className="text-sm font-medium text-slate-700">Username</span>
              <input
                value={form.username}
                onChange={(event) => setForm((current) => ({ ...current, username: event.target.value }))}
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-brand-400"
                placeholder="minh.anh"
              />
            </label>

            <label className="block space-y-2">
              <span className="text-sm font-medium text-slate-700">Password</span>
              <input
                type="password"
                value={form.password}
                onChange={(event) => setForm((current) => ({ ...current, password: event.target.value }))}
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-brand-400"
                placeholder="hcmut123"
              />
            </label>

            <label className="block space-y-2">
              <span className="text-sm font-medium text-slate-700">Role</span>
              <select
                value={form.role}
                onChange={(event) => setForm((current) => ({ ...current, role: event.target.value }))}
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-brand-400"
              >
                {roles.map((role) => (
                  <option key={role} value={role}>
                    {getRoleLabel(role)}
                  </option>
                ))}
              </select>
            </label>

            {status === "invalid" || status === "deactivated" ? (
              <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <p>{message}</p>
                </div>
              </div>
            ) : null}

            {status === "service" ? (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-700">
                <div className="flex items-start gap-3">
                  <ServerCrash className="mt-0.5 h-4 w-4 shrink-0" />
                  <p>{message}</p>
                </div>
              </div>
            ) : null}

            <Button type="submit" className="w-full">
              {status === "loading" ? "Signing in..." : "Login with HCMUT SSO"}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-500">
            <Link to="/" className="font-semibold text-brand-800">
              Back to home
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
