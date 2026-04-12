import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, CreditCard, XCircle } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Button } from "../components/Button";
import { FeeBreakdownCard } from "../components/FeeBreakdownCard";
import { FeeRulesCard } from "../components/FeeRulesCard";
import { PageHeader } from "../components/PageHeader";
import { parkingLotsById } from "../data/mockData";
import { useAppData } from "../context/AppStore";
import { useAuth } from "../context/AuthContext";
import { formatCurrency, formatDateTime } from "../utils/date";

function buildFormState({ activeReservation, currentUser, ticket }) {
  return {
    sessionId: ticket?.sessionId ?? (activeReservation ? `RSV-${activeReservation.spotLabel}` : "SPMS-2026-0411-01"),
    fullName: ticket?.fullName ?? currentUser.name,
    plateNumber: ticket?.plateNumber ?? "59A2-123.45",
    lotId: ticket?.lotId ?? activeReservation?.lotId ?? "p1",
    amount: String(ticket?.amount ?? 12000),
    method: "BKPay Card",
    account: "9704 0000 0000 1234",
    lineItems: ticket?.feeLineItems ?? [],
    formula: ticket?.feeFormula ?? `${currentUser.role} billing`,
    checkInTime: ticket?.entryTime ?? null,
    checkOutTime: ticket?.exitTime ?? null,
    duration: ticket?.duration ?? "-",
    baseFee: ticket?.baseFee ?? ticket?.amount ?? 0,
    extraFee: ticket?.extraFee ?? 0,
    penaltyFee: ticket?.penaltyFee ?? 0,
    adjustmentFee: ticket?.adjustmentFee ?? 0,
  };
}

export function BKPayDemoPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { currentUser } = useAuth();
  const { activeReservation, feeRules, submitPayment } = useAppData();
  const ticket = location.state?.ticket ?? null;
  const [result, setResult] = useState(null);
  const [form, setForm] = useState(() =>
    buildFormState({ activeReservation, currentUser, ticket }),
  );

  useEffect(() => {
    setForm(buildFormState({ activeReservation, currentUser, ticket }));
  }, [activeReservation, currentUser, ticket]);

  const preview = useMemo(
    () => ({
      ...form,
      amountNumber: Number(form.amount || 0),
    }),
    [form],
  );

  const handleSubmit = async (event) => {
    event.preventDefault();
    await new Promise((resolve) => setTimeout(resolve, 650));

    const failed = preview.account.replace(/\s/g, "").endsWith("00") || preview.amountNumber <= 0;
    const payment = submitPayment({
      sessionId: preview.sessionId,
      userId: ticket?.userId ?? currentUser.id,
      userName: preview.fullName,
      lotId: preview.lotId,
      vehiclePlate: preview.plateNumber,
      amount: preview.amountNumber,
      method: preview.method,
      entryTime: ticket?.entryTime,
      exitTime: ticket?.exitTime,
      duration: ticket?.duration,
      role: ticket?.role ?? currentUser.role,
      formula: ticket?.feeFormula ?? preview.formula,
      lineItems: ticket?.feeLineItems ?? preview.lineItems,
      baseFee: ticket?.baseFee ?? preview.baseFee,
      extraFee: ticket?.extraFee ?? preview.extraFee,
      penaltyFee: ticket?.penaltyFee ?? preview.penaltyFee,
      adjustmentFee: ticket?.adjustmentFee ?? preview.adjustmentFee,
      status: failed ? "Failed" : "Paid",
    });

    setResult({
      ...payment,
      fullName: preview.fullName,
      plateNumber: preview.plateNumber,
      failed,
    });

    if (!failed && ticket?.sessionId) {
      window.setTimeout(() => {
        navigate("/history", {
          state: {
            highlightSessionId: ticket.sessionId,
          },
        });
      }, 900);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="BKPay"
        title="Payment"
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.1fr)_minmax(20rem,0.9fr)]">
        <form onSubmit={handleSubmit} className="surface-card min-w-0 p-6">
          {ticket ? (
            <div className="mb-6 rounded-3xl border border-brand-100 bg-brand-50/70 p-4 text-sm text-slate-600">
              <div className="mt-3 grid gap-2 md:grid-cols-2">
                <p>
                  Session: <span className="font-semibold text-slate-900">{ticket.sessionId}</span>
                </p>
                <p>
                  Lot: <span className="font-semibold text-slate-900">{parkingLotsById[ticket.lotId]?.name}</span>
                </p>
                <p>
                  Date: <span className="font-semibold text-slate-900">{formatDateTime(ticket.date)}</span>
                </p>
                <p>
                  Status: <span className="font-semibold text-slate-900">{ticket.paymentStatus}</span>
                </p>
              </div>
            </div>
          ) : null}

          <div className="grid gap-5 md:grid-cols-2">
            {[
              ["sessionId", "Parking session ID"],
              ["fullName", "User full name"],
              ["plateNumber", "Vehicle plate number"],
              ["lotId", "Parking lot"],
              ["amount", "Amount"],
              ["method", "Payment method"],
              ["account", "BKPay card/account input"],
            ].map(([key, label]) => (
              <label key={key} className="block min-w-0 space-y-2">
                <span className="text-sm font-medium text-slate-700">{label}</span>
                {key === "method" ? (
                  <select
                    value={form[key]}
                    onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.value }))}
                    className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-brand-400"
                  >
                    <option>BKPay Card</option>
                    <option>BKPay QR</option>
                    <option>Campus Wallet</option>
                  </select>
                ) : (
                  <input
                    value={form[key]}
                    onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.value }))}
                    className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-brand-400"
                  />
                )}
              </label>
            ))}
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Button type="submit">
              <CreditCard className="h-4 w-4" />
              Confirm payment
            </Button>
            {ticket ? (
              <Link
                to="/history"
                className="inline-flex min-h-[44px] flex-wrap items-center justify-center rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-center text-sm font-semibold leading-5 text-slate-700 transition hover:bg-slate-50"
              >
                Back to history
              </Link>
            ) : null}
          </div>
        </form>

        <div className="surface-card min-w-0 p-6">
          <h2 className="text-xl font-semibold text-slate-900">Receipt</h2>

          {result ? (
            <div className="mt-6 space-y-4">
              <div
                className={`rounded-3xl border p-5 ${
                  result.failed
                    ? "border-rose-200 bg-rose-50 text-rose-700"
                    : "border-emerald-200 bg-emerald-50 text-emerald-700"
                }`}
              >
                <div className="flex items-start gap-3">
                  {result.failed ? <XCircle className="h-5 w-5" /> : <CheckCircle2 className="h-5 w-5" />}
                  <p className="font-semibold leading-6">
                    {result.failed
                      ? "Payment failed"
                      : ticket
                        ? "Payment completed. Returning to Parking History..."
                        : "Payment completed"}
                  </p>
                </div>
              </div>

              <div className="rounded-3xl border border-slate-200 bg-slate-50 p-5 text-sm text-slate-600">
                <div className="grid gap-3 md:grid-cols-2">
                  <p>Receipt ID: <span className="font-semibold text-slate-900">{result.id}</span></p>
                  <p>Session: <span className="font-semibold text-slate-900">{result.sessionId}</span></p>
                  <p>Name: <span className="font-semibold text-slate-900">{result.fullName}</span></p>
                  <p>Plate: <span className="font-semibold text-slate-900">{result.plateNumber}</span></p>
                  <p>Amount: <span className="font-semibold text-slate-900">{formatCurrency(result.amount)}</span></p>
                  <p>Status: <span className="font-semibold text-slate-900">{result.status}</span></p>
                </div>
                <p className="mt-4">Created at {formatDateTime(result.createdAt)}</p>
              </div>

              <FeeBreakdownCard
                className="border-none p-0 shadow-none"
                data={{
                  ...ticket,
                  ...result,
                  amount: result.amount,
                  lineItems: ticket?.feeLineItems ?? preview.lineItems,
                  formula: ticket?.feeFormula ?? preview.formula,
                  checkInTime: ticket?.entryTime ?? preview.checkInTime,
                  checkOutTime: ticket?.exitTime ?? preview.checkOutTime,
                  duration: ticket?.duration ?? preview.duration,
                }}
              />
              <FeeRulesCard feeRules={feeRules} />
            </div>
          ) : (
            <div className="mt-6 space-y-4">
              {ticket ? (
                <FeeBreakdownCard
                  className="border-none p-0 shadow-none"
                  data={{
                    ...ticket,
                    checkInTime: ticket.entryTime,
                    checkOutTime: ticket.exitTime,
                  }}
                />
              ) : (
                <div className="rounded-3xl border border-dashed border-slate-300 bg-slate-50 px-5 py-16 text-center text-sm text-slate-500">
                  No payment selected.
                </div>
              )}
              <FeeRulesCard feeRules={feeRules} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
