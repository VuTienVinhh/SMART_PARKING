import { useState } from "react";
import { BarrierIndicator } from "../components/BarrierIndicator";
import { Button } from "../components/Button";
import { OperationTimeline } from "../components/OperationTimeline";
import { PageHeader } from "../components/PageHeader";
import { StatusBadge } from "../components/StatusBadge";
import { useAppData } from "../context/AppStore";
import { useAuth } from "../context/AuthContext";
import { formatDateTime } from "../utils/date";

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function GuestTicketPage() {
  const {
    barrierStates,
    getGuestTicketsForCurrentUser,
    guestTickets,
    issueGuestTicket,
    printGuestTicket,
    parkingLots,
    parkingLotsById,
    setBarrierStatus,
  } = useAppData();
  const { currentUser } = useAuth();
  const [visitorName, setVisitorName] = useState("");
  const [vehiclePlate, setVehiclePlate] = useState("51G-889.90");
  const [ticketType, setTicketType] = useState("RFID ticket");
  const [lotId, setLotId] = useState("p1");
  const [stateLabel, setStateLabel] = useState("Idle");
  const [timeline, setTimeline] = useState([]);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [ticketPreview, setTicketPreview] = useState(null);

  const gateId = "guest-entry";
  const barrierStatus = barrierStates[gateId]?.status ?? "closed";
  const guestLots = parkingLots.filter((lot) => lot.allowedRoles.includes("guest"));
  const selectedLot = parkingLotsById[lotId];
  const visibleTickets =
    currentUser?.role === "guest" ? getGuestTicketsForCurrentUser?.() ?? [] : guestTickets;

  function appendLog(label, meta) {
    setTimeline((current) => [
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        label,
        meta,
        timestamp: new Date().toISOString(),
      },
      ...current,
    ]);
  }

  async function runIssue(mode = "normal", overrides = {}) {
    const nextVisitorName = overrides.visitorName ?? visitorName;
    const nextVehiclePlate = overrides.vehiclePlate ?? vehiclePlate;
    const nextTicketType = overrides.ticketType ?? ticketType;
    const nextLotId = overrides.lotId ?? lotId;
    setBusy(true);
    setTimeline([]);
    setResult(null);
    setVisitorName(nextVisitorName);
    setVehiclePlate(nextVehiclePlate);
    setTicketType(nextTicketType);
    setLotId(nextLotId);
    setBarrierStatus(gateId, "closed");
    setStateLabel("Creating session");
    appendLog("Entry request received", nextVehiclePlate || "No vehicle plate");
    await wait(400);

    if (mode === "failure") {
      setStateLabel("Session failed");
      appendLog("Session failed", "Activation error");
      setBusy(false);
      return;
    }

    const issued = issueGuestTicket({
      visitorName: nextVisitorName,
      vehiclePlate: nextVehiclePlate,
      ticketType: nextTicketType,
      lotId: nextLotId,
      gateId,
    });

    if (!issued.ok) {
      const message =
        issued.type === "full"
          ? "No spaces available"
          : issued.type === "denied"
            ? "Assigned lot is restricted"
            : "Activation error";
      setStateLabel(issued.type === "full" ? "Parking full" : issued.type === "denied" ? "Lot restricted" : "Session failed");
      appendLog("Session failed", message);
      setBusy(false);
      return;
    }

    appendLog("Ticket created", `${issued.ticket.serial} / ${issued.ticket.type}`);
    appendLog("Session created", `${issued.session.sessionId} / ${issued.spot.label}`);
    await wait(250);
    setBarrierStatus(gateId, "opening");
    appendLog("Barrier opening", gateId);
    await wait(350);
    setBarrierStatus(gateId, "open");
    appendLog("Guest admitted", issued.ticket.vehiclePlate);
    setStateLabel("Session active");
    setResult(issued);
    setBusy(false);
  }

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Guest Entry" title="Guest entry" />

      {currentUser?.role === "admin" ? (
        <div className="surface-card p-6">
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={() => runIssue("normal")} disabled={busy}>
            Create guest session
          </Button>
          <Button
            variant="secondary"
            onClick={() => runIssue("failure", { vehiclePlate: "51G-FAIL.00" })}
            disabled={busy}
          >
            Session failure
          </Button>
        </div>
        </div>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.1fr)_minmax(20rem,0.9fr)]">
        <div className="space-y-6">
          {currentUser?.role === "admin" ? (
          <div className="surface-card p-6">
            <div className="grid gap-5 md:grid-cols-2">
              <label className="block space-y-2">
                <span className="text-sm font-medium text-slate-700">Visitor name</span>
                <input
                  value={visitorName}
                  onChange={(event) => setVisitorName(event.target.value)}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-brand-400"
                />
              </label>

              <label className="block space-y-2">
                <span className="text-sm font-medium text-slate-700">Vehicle plate</span>
                <input
                  value={vehiclePlate}
                  onChange={(event) => setVehiclePlate(event.target.value.toUpperCase())}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-brand-400"
                />
              </label>

              <label className="block space-y-2">
                <span className="text-sm font-medium text-slate-700">Ticket type</span>
                <select
                  value={ticketType}
                  onChange={(event) => setTicketType(event.target.value)}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-brand-400"
                >
                  <option>RFID ticket</option>
                  <option>QR paper ticket</option>
                </select>
              </label>

              <label className="block space-y-2">
                <span className="text-sm font-medium text-slate-700">Assigned lot</span>
                <select
                  value={lotId}
                  onChange={(event) => setLotId(event.target.value)}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-brand-400"
                >
                  {guestLots.map((lot) => (
                    <option key={lot.id} value={lot.id}>
                      {lot.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="mt-6 grid gap-4 md:grid-cols-[minmax(0,1fr)_18rem]">
              <div className="rounded-3xl border border-slate-200 bg-slate-50 p-5">
                <p className="text-sm font-medium text-slate-500">Status</p>
                <p className="mt-2 text-2xl font-semibold text-slate-900">{stateLabel}</p>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div>
                    <p className="text-xs uppercase tracking-[0.16em] text-slate-400">Available slots</p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">{selectedLot?.availableSlots ?? 0}</p>
                  </div>
                  {result?.ticket ? (
                    <>
                      <div>
                        <p className="text-xs uppercase tracking-[0.16em] text-slate-400">Serial</p>
                        <p className="mt-1 text-sm font-semibold text-slate-900">{result.ticket.serial}</p>
                      </div>
                      <div>
                        <p className="text-xs uppercase tracking-[0.16em] text-slate-400">Spot</p>
                        <p className="mt-1 text-sm font-semibold text-slate-900">{result.spot.label}</p>
                      </div>
                    </>
                  ) : null}
                </div>
              </div>

              <BarrierIndicator label="Entry barrier" status={barrierStatus} />
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <Button onClick={() => runIssue("normal")} disabled={busy}>
                Create session
              </Button>
              {result?.ticket ? (
                <Button
                  variant="secondary"
                  onClick={() => {
                    printGuestTicket({ ticketId: result.ticket.id });
                    setTicketPreview({
                      ...result.ticket,
                      printedAt: new Date().toISOString(),
                    });
                  }}
                >
                  Print ticket
                </Button>
              ) : null}
              <Button variant="secondary" onClick={() => setBarrierStatus(gateId, "closed")} disabled={busy}>
                Reset barrier
              </Button>
            </div>
          </div>
          ) : (
            <div className="surface-card p-6">
              <h3 className="text-lg font-semibold text-slate-900">Current session</h3>
              {visibleTickets[0] ? (
                <div className="mt-5 grid gap-3 md:grid-cols-2">
                  <div className="panel-muted min-w-0 p-4">
                    <p className="text-sm text-slate-500">Ticket serial</p>
                    <p className="mt-2 text-lg font-semibold text-slate-900">{visibleTickets[0].serial}</p>
                  </div>
                  <div className="panel-muted min-w-0 p-4">
                    <p className="text-sm text-slate-500">Assigned lot</p>
                    <p className="mt-2 text-lg font-semibold text-slate-900">
                      {parkingLotsById[visibleTickets[0].lotId]?.name}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="mt-5 rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-4 py-10 text-center text-sm text-slate-500">
                  No active session.
                </div>
              )}
            </div>
          )}

          <div className="surface-card p-6">
            <h3 className="text-lg font-semibold text-slate-900">Printed entries</h3>
            <div className="mt-5 space-y-3">
              {visibleTickets.slice(0, 5).map((ticket) => (
                <div key={ticket.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900">{ticket.serial}</p>
                      <p className="break-words text-sm text-slate-500">{ticket.vehiclePlate}</p>
                    </div>
                    <StatusBadge status={ticket.status === "Active" ? "available" : "denied"}>
                      {ticket.status}
                    </StatusBadge>
                  </div>
                  <p className="mt-3 text-sm text-slate-500">
                    {parkingLotsById[ticket.lotId]?.name} / {ticket.type} / {formatDateTime(ticket.issuedAt)}
                  </p>
                  {ticket.printedAt ? (
                    <p className="mt-1.5 text-sm text-slate-500">Printed {formatDateTime(ticket.printedAt)}</p>
                  ) : null}
                </div>
              ))}
            </div>
          </div>
        </div>

        <OperationTimeline items={timeline} />
      </div>

      {ticketPreview ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 px-4 py-8">
          <div className="surface-card w-full max-w-lg p-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-brand-700">Printable ticket</p>
                <h2 className="mt-2 text-2xl font-semibold text-slate-900">{ticketPreview.serial}</h2>
              </div>
              <Button variant="secondary" onClick={() => setTicketPreview(null)}>
                Close
              </Button>
            </div>

            <div className="mt-5 rounded-[28px] border border-slate-200 bg-slate-50 p-5">
              <div className="grid gap-3 md:grid-cols-2">
                <div>
                  <p className="text-sm text-slate-500">Guest</p>
                  <p className="mt-1 text-base font-semibold text-slate-900">{ticketPreview.guestName || "Guest Visitor"}</p>
                </div>
                <div>
                  <p className="text-sm text-slate-500">Vehicle plate</p>
                  <p className="mt-1 text-base font-semibold text-slate-900">{ticketPreview.vehiclePlate}</p>
                </div>
                <div>
                  <p className="text-sm text-slate-500">Lot</p>
                  <p className="mt-1 text-base font-semibold text-slate-900">{parkingLotsById[ticketPreview.lotId]?.name}</p>
                </div>
                <div>
                  <p className="text-sm text-slate-500">Spot</p>
                  <p className="mt-1 text-base font-semibold text-slate-900">{ticketPreview.spotLabel}</p>
                </div>
                <div className="md:col-span-2">
                  <p className="text-sm text-slate-500">Issued time</p>
                  <p className="mt-1 text-base font-semibold text-slate-900">{formatDateTime(ticketPreview.issuedAt)}</p>
                </div>
              </div>
              <div className="mt-5 rounded-2xl border border-slate-300 bg-white px-4 py-5">
                <div className="grid grid-cols-12 gap-1">
                  {Array.from({ length: 72 }).map((_, index) => (
                    <span
                      key={index}
                      className={`h-6 rounded-sm ${index % 3 === 0 || index % 5 === 0 ? "bg-slate-900" : "bg-slate-200"}`}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap justify-end gap-3">
              <Button variant="secondary" onClick={() => window.print()}>
                Print now
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
