import {
  ArrowRight,
  BellRing,
  CreditCard,
  MapPinned,
  ShieldCheck,
  Waves,
} from "lucide-react";
import { Link } from "react-router-dom";
import { useAppData } from "../context/AppStore";

const features = [
  {
    title: "HCMUT SSO",
    description: "Role-based access",
    icon: ShieldCheck,
  },
  {
    title: "IoT Monitoring",
    description: "Live occupancy",
    icon: Waves,
  },
  {
    title: "BKPay",
    description: "Payments",
    icon: CreditCard,
  },
  {
    title: "Campus Map",
    description: "Lot view",
    icon: MapPinned,
  },
];

export function LandingPage() {
  const { parkingLots, totalSystemStats } = useAppData();

  return (
    <div className="min-h-screen bg-brand-950 text-white">
      <section className="hero-grid relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(59,130,246,0.32),transparent_28%),radial-gradient(circle_at_bottom_left,rgba(56,189,248,0.16),transparent_22%)]" />
        <div className="relative mx-auto max-w-7xl px-6 py-10 lg:px-8 lg:py-14">
          <header className="flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="font-display text-xl font-semibold">IoT-SPMS</p>
              <p className="text-sm text-white/60">HCMUT Parking</p>
            </div>
            <Link
              to="/login"
              className="inline-flex min-h-[44px] flex-wrap items-center gap-2 rounded-2xl border border-white/15 bg-white/10 px-4 py-2 text-center text-sm font-semibold leading-5 text-white transition hover:bg-white/15"
            >
              Login with HCMUT SSO
              <ArrowRight className="h-4 w-4" />
            </Link>
          </header>

          <div className="mt-16 grid gap-10 lg:grid-cols-[1.15fr_0.85fr]">
            <div className="max-w-3xl">
              <h1 className="mt-5 max-w-4xl text-balance font-display text-5xl font-semibold leading-tight lg:text-6xl">
                Smart Parking Management for HCMUT
              </h1>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  to="/login"
                  className="inline-flex min-h-[48px] flex-wrap items-center gap-2 rounded-2xl bg-white px-5 py-3 text-center text-sm font-semibold leading-5 text-brand-950 transition hover:bg-slate-100"
                >
                  Login with HCMUT SSO
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <a
                  href="#lots"
                  className="inline-flex min-h-[48px] flex-wrap items-center gap-2 rounded-2xl border border-white/15 bg-white/10 px-5 py-3 text-center text-sm font-semibold leading-5 text-white transition hover:bg-white/15"
                >
                  Explore parking lots
                </a>
              </div>
            </div>

            <div className="animate-float rounded-[36px] border border-white/10 bg-white/10 p-6 shadow-soft backdrop-blur">
              <div className="rounded-[28px] bg-white p-5 text-slate-900">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.24em] text-brand-700">
                      System snapshot
                    </p>
                    <h2 className="mt-2 text-2xl font-semibold">
                      {totalSystemStats.occupied} / {totalSystemStats.total} slots occupied
                    </h2>
                  </div>
                  <div className="rounded-2xl bg-brand-50 p-3 text-brand-900">
                    <BellRing className="h-5 w-5" />
                  </div>
                </div>

                <div className="mt-6 space-y-4">
                  {parkingLots.map((lot) => (
                    <div key={lot.id} className="rounded-3xl border border-slate-200 bg-slate-50 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-4">
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900">{lot.name}</p>
                          <p className="break-words text-sm text-slate-500">{lot.accessLabel}</p>
                        </div>
                        <p className="text-sm font-semibold text-brand-800">{lot.statusLabel}</p>
                      </div>
                      <div className="mt-3 grid grid-cols-3 gap-3 text-sm">
                        <div className="rounded-2xl bg-white p-3 text-center">
                          <p className="text-slate-400">Occupied</p>
                          <p className="font-semibold text-slate-900">{lot.occupiedSlots}</p>
                        </div>
                        <div className="rounded-2xl bg-white p-3 text-center">
                          <p className="text-slate-400">Total</p>
                          <p className="font-semibold text-slate-900">{lot.totalSlots}</p>
                        </div>
                        <div className="rounded-2xl bg-white p-3 text-center">
                          <p className="text-slate-400">Available</p>
                          <p className="font-semibold text-emerald-700">{lot.availableSlots}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="lots" className="mx-auto max-w-7xl px-6 py-16 lg:px-8">
        <div className="grid gap-6 lg:grid-cols-4">
          {features.map((feature) => (
            <div key={feature.title} className="min-w-0 rounded-[28px] border border-white/10 bg-white/5 p-6 backdrop-blur">
              <div className="inline-flex rounded-2xl bg-white/10 p-3 text-sky-200">
                <feature.icon className="h-5 w-5" />
              </div>
              <h3 className="mt-5 break-words text-xl font-semibold">{feature.title}</h3>
              <p className="mt-3 text-sm text-white/65">{feature.description}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
