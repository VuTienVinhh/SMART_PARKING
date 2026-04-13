import { useEffect, useState } from "react";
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

function TicketPreviewModal({ ticket, parkingLotsById, onClose }) {
  if (!ticket) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 px-4 py-8">
      <div className="surface-card w-full max-w-lg p-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-brand-700">
              Printable ticket
            </p>
            <h2 className="mt-2 text-2xl font-semibold text-slate-900">{ticket.serial}</h2>
          </div>
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
        </div>

        <div className="mt-5 rounded-[28px] border border-slate-200 bg-slate-50 p-5">
          <div className="grid gap-3 md:grid-cols-2">
            <div>
              <p className="text-sm text-slate-500">Guest</p>
              <p className="mt-1 text-base font-semibold text-slate-900">
                {ticket.guestName || "Guest Visitor"}
              </p>
            </div>
            <div>
              <p className="text-sm text-slate-500">Vehicle plate</p>
              <p className="mt-1 text-base font-semibold text-slate-900">{ticket.vehiclePlate}</p>
            </div>
            <div>
              <p className="text-sm text-slate-500">Lot</p>
              <p className="mt-1 text-base font-semibold text-slate-900">
                {parkingLotsById[ticket.lotId]?.name}
              </p>
            </div>
            <div>
              <p className="text-sm text-slate-500">Spot</p>
              <p className="mt-1 text-base font-semibold text-slate-900">{ticket.spotLabel}</p>
            </div>
            <div className="md:col-span-2">
              <p className="text-sm text-slate-500">Issued time</p>
              <p className="mt-1 text-base font-semibold text-slate-900">
                {formatDateTime(ticket.issuedAt)}
              </p>
            </div>
          </div>

          <div className="mt-5 rounded-2xl border border-slate-300 bg-white px-4 py-5">
            <div className="grid grid-cols-12 gap-1">
              {Array.from({ length: 72 }).map((_, index) => (
                <span
                  key={index}
                  className={`h-6 rounded-sm ${
                    index % 3 === 0 || index % 5 === 0 ? "bg-slate-900" : "bg-slate-200"
                  }`}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap justify-end gap-3">
          <Button variant="secondary" onClick={() => window.print()}>
            Print ticket
          </Button>
        </div>
      </div>
    </div>
  );
}

export function GuestTicketPage() {
  const {
    barrierStates,
    getGuestTicketsForCurrentUser,
    guestTickets,
    issueGuestTicket,
    parkingLots,
    parkingLotsById,
    printGuestTicket,
    setBarrierStatus,
  } = useAppData();
  const { currentUser } = useAuth();
  const [visitorName, setVisitorName] = useState(currentUser?.role === "guest" ? currentUser.name : "");
  const [vehiclePlate, setVehiclePlate] = useState(currentUser?.vehiclePlate ?? "51G-889.90");
  const [ticketType, setTicketType] = useState("QR paper ticket");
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

  useEffect(() => {
    if (currentUser?.role === "guest") {
      setVisitorName(currentUser.name);
      setVehiclePlate(currentUser.vehiclePlate ?? "");
    }
  }, [currentUser]);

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

  async function handleGenerateTicket() {
    setBusy(true);
    setTimeline([]);
    setResult(null);
    setBarrierStatus(gateId, "closed");
    setStateLabel("Creating session");
    appendLog("Entry request received", vehiclePlate || "No vehicle plate");
    await wait(400);

    const issued = issueGuestTicket({
      visitorName,
      vehiclePlate,
      ticketType,
      lotId,
      gateId,
    });

    if (!issued.ok) {
      const message =
        issued.type === "full"
          ? "No spaces available"
          : issued.type === "vehicle_required"
            ? "Vehicle plate required"
            : issued.type === "already_checked_in"
              ? "Active guest session already exists"
              : "Session could not be created";

      setStateLabel(
        issued.type === "full"
          ? "Parking full"
          : issued.type === "vehicle_required"
            ? "Vehicle required"
            : issued.type === "already_checked_in"
              ? "Active session found"
              : "Entry blocked",
      );
      appendLog("Session failed", message);
      setBusy(false);
      return;
    }

    appendLog("Ticket created", `${issued.ticket.serial} / ${issued.ticket.type}`);
    appendLog("Spot assigned", `${issued.session.sessionId} / ${issued.spot.label}`);
    await wait(250);
    setBarrierStatus(gateId, "opening");
    appendLog("Barrier opening", gateId);
    await wait(350);
    setBarrierStatus(gateId, "open");
    appendLog("Barrier open", issued.ticket.vehiclePlate);
    setStateLabel("Ticket ready");
    setResult(issued);
    setBusy(false);
  }

  function handlePrintTicket(ticket) {
    const printed = printGuestTicket({ ticketId: ticket.id });
    if (!printed?.ok) {
      return;
    }

    setTicketPreview({
      ...ticket,
      printedAt: printed.printedAt,
    });
    appendLog("Ticket printed", ticket.serial);
  }

  const latestTicket = result?.ticket ?? visibleTickets[0] ?? null;

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Guest Entry" title="Guest entry" />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.1fr)_minmax(20rem,0.9fr)]">
        <div className="space-y-6">
          <div className="surface-card p-6">
            <div className="grid gap-5 md:grid-cols-2">
              <label className="block space-y-2">
                <span className="text-sm font-medium text-slate-700">Guest name</span>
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
                  <option>QR paper ticket</option>
                  <option>RFID ticket</option>
                </select>
              </label>

              <label className="block space-y-2">
                <span className="text-sm font-medium text-slate-700">Parking lot</span>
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
                    <p className="text-xs uppercase tracking-[0.16em] text-slate-400">
                      Available slots
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">
                      {selectedLot?.availableSlots ?? 0}
                    </p>
                  </div>
                  {result?.ticket ? (
                    <>
                      <div>
                        <p className="text-xs uppercase tracking-[0.16em] text-slate-400">
                          Ticket serial
                        </p>
                        <p className="mt-1 text-sm font-semibold text-slate-900">
                          {result.ticket.serial}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs uppercase tracking-[0.16em] text-slate-400">
                          Spot
                        </p>
                        <p className="mt-1 text-sm font-semibold text-slate-900">
                          {result.spot.label}
                        </p>
                      </div>
                    </>
                  ) : null}
                </div>
              </div>

              <BarrierIndicator label="Entry barrier" status={barrierStatus} />
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <Button onClick={handleGenerateTicket} disabled={busy}>
                Generate ticket
              </Button>
              {result?.ticket ? (
                <Button
                  variant="secondary"
                  onClick={() => handlePrintTicket(result.ticket)}
                >
                  Print ticket
                </Button>
              ) : null}
              <Button
                variant="secondary"
                onClick={() => setBarrierStatus(gateId, "closed")}
                disabled={busy}
              >
                Reset barrier
              </Button>
            </div>
          </div>

          <div className="surface-card p-6">
            <h3 className="text-lg font-semibold text-slate-900">Active tickets</h3>
            <div className="mt-5 space-y-3">
              {visibleTickets.length ? (
                visibleTickets.slice(0, 5).map((ticket) => (
                  <div
                    key={ticket.id}
                    className="rounded-2xl border border-slate-200 bg-slate-50 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900">{ticket.serial}</p>
                        <p className="break-words text-sm text-slate-500">
                          {ticket.vehiclePlate}
                        </p>
                      </div>
                      <StatusBadge
                        status={ticket.status === "Active" ? "available" : "denied"}
                      >
                        {ticket.status}
                      </StatusBadge>
                    </div>
                    <p className="mt-3 text-sm text-slate-500">
                      {parkingLotsById[ticket.lotId]?.name} / {ticket.spotLabel} /{" "}
                      {formatDateTime(ticket.issuedAt)}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-3">
                      <Button
                        variant="secondary"
                        onClick={() => handlePrintTicket(ticket)}
                      >
                        Print ticket
                      </Button>
                      {ticket.printedAt ? (
                        <span className="inline-flex items-center rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600">
                          Printed {formatDateTime(ticket.printedAt)}
                        </span>
                      ) : null}
                    </div>
                  </div>
                ))
              ) : (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-4 py-10 text-center text-sm text-slate-500">
                  No active guest ticket.
                </div>
              )}
            </div>
          </div>

          {latestTicket ? (
            <div className="surface-card p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-lg font-semibold text-slate-900">Ticket preview</h3>
                <StatusBadge status={latestTicket.printedAt ? "available" : "pending"}>
                  {latestTicket.printedAt ? "Printed" : "Ready to print"}
                </StatusBadge>
              </div>
              <div className="mt-5 rounded-[28px] border border-slate-200 bg-slate-50 p-5">
                <div className="grid gap-3 md:grid-cols-2">
                  <div>
                    <p className="text-sm text-slate-500">Ticket serial</p>
                    <p className="mt-1 text-base font-semibold text-slate-900">
                      {latestTicket.serial}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-slate-500">Vehicle plate</p>
                    <p className="mt-1 text-base font-semibold text-slate-900">
                      {latestTicket.vehiclePlate}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-slate-500">Lot</p>
                    <p className="mt-1 text-base font-semibold text-slate-900">
                      {parkingLotsById[latestTicket.lotId]?.name}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-slate-500">Spot</p>
                    <p className="mt-1 text-base font-semibold text-slate-900">
                      {latestTicket.spotLabel}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ) : null}
        </div>

        <OperationTimeline items={timeline} />
      </div>

      <TicketPreviewModal
        ticket={ticketPreview}
        parkingLotsById={parkingLotsById}
        onClose={() => setTicketPreview(null)}
      />
    </div>
  );
}
