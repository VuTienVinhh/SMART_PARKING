import { StatusBadge } from "../components/StatusBadge";
import { PageHeader } from "../components/PageHeader";
import { useAppData } from "../context/AppStore";
import { useAuth } from "../context/AuthContext";
import { formatDateTime } from "../utils/date";
import { parkingLotsById } from "../data/mockData";

export function TicketStatusPage() {
  const { currentUser } = useAuth();
  const { activeSessions, getGuestTicketsForCurrentUser } = useAppData();
  const guestTickets = getGuestTicketsForCurrentUser?.() ?? [];
  const activeSession = activeSessions.find(
    (session) => session.role === "guest" && session.userId === currentUser?.id,
  );

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Ticket Status" title="Ticket status" />

      <div className="surface-card p-6">
        <h2 className="text-xl font-semibold text-slate-900">Current session</h2>
        {activeSession ? (
          <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            <div className="panel-muted p-4">
              <p className="text-sm text-slate-500">Ticket</p>
              <p className="mt-2 text-lg font-semibold text-slate-900">{activeSession.ticketSerial}</p>
            </div>
            <div className="panel-muted p-4">
              <p className="text-sm text-slate-500">Lot</p>
              <p className="mt-2 text-lg font-semibold text-slate-900">{parkingLotsById[activeSession.lotId]?.name}</p>
            </div>
            <div className="panel-muted p-4">
              <p className="text-sm text-slate-500">Spot</p>
              <p className="mt-2 text-lg font-semibold text-slate-900">{activeSession.spotLabel}</p>
            </div>
            <div className="panel-muted p-4">
              <p className="text-sm text-slate-500">Check-in</p>
              <p className="mt-2 text-lg font-semibold text-slate-900">{formatDateTime(activeSession.entryTime)}</p>
            </div>
          </div>
        ) : (
          <div className="mt-5 rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-4 py-10 text-center text-sm text-slate-500">
            No active guest session.
          </div>
        )}
      </div>

      <div className="surface-card p-6">
        <h2 className="text-xl font-semibold text-slate-900">Printed tickets</h2>
        <div className="mt-5 space-y-3">
          {guestTickets.length ? (
            guestTickets.map((ticket) => (
              <div key={ticket.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="font-semibold text-slate-900">{ticket.serial}</p>
                  <StatusBadge status={ticket.status === "Active" ? "available" : "manual"}>
                    {ticket.status}
                  </StatusBadge>
                </div>
                <p className="mt-3 text-sm text-slate-500">
                  {ticket.vehiclePlate} / {ticket.spotLabel} / {formatDateTime(ticket.issuedAt)}
                </p>
                {ticket.printedAt ? (
                  <p className="mt-1.5 text-sm text-slate-500">Printed {formatDateTime(ticket.printedAt)}</p>
                ) : null}
              </div>
            ))
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-4 py-10 text-center text-sm text-slate-500">
              No printed tickets.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
