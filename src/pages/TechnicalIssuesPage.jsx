import { Button } from "../components/Button";
import { FeeBreakdownCard } from "../components/FeeBreakdownCard";
import { PageHeader } from "../components/PageHeader";
import { StatusBadge } from "../components/StatusBadge";
import { useAppData } from "../context/AppStore";
import { formatDateTime, formatDurationFromMinutes } from "../utils/date";

export function TechnicalIssuesPage() {
  const { activeSessions, feeRules, technicalIssues, reviewTechnicalIssue } = useAppData();
  const highlightedTicket = technicalIssues[0] ?? null;
  const relatedSession = highlightedTicket?.sessionId
    ? activeSessions.find((session) => session.sessionId === highlightedTicket.sessionId) ?? null
    : null;
  const estimatedMinutes =
    relatedSession && highlightedTicket?.attemptedCheckOutTime
      ? Math.max(
          1,
          Math.ceil(
            (new Date(highlightedTicket.attemptedCheckOutTime).getTime() -
              new Date(relatedSession.entryTime).getTime()) /
              60000,
          ),
        )
      : 0;
  const estimatedBlocks = Math.max(1, Math.ceil(estimatedMinutes / 60));
  const estimatedBaseFee =
    relatedSession?.role === "guest"
      ? estimatedBlocks * feeRules.guest.baseHour
      : relatedSession?.role === "staff"
        ? estimatedBlocks * feeRules.staff.baseHour
        : relatedSession?.role === "student"
          ? estimatedBlocks * feeRules.student.baseHour
          : 0;
  const estimatedPenaltyFee =
    highlightedTicket?.category === "Lost guest ticket" ? feeRules.lostTicketPenalty : 0;
  const estimatedAdjustmentFee =
    highlightedTicket?.category === "Sensor failure checkout"
      ? feeRules.technicalAdjustment
      : 0;

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Technical Issues" title="Technical issues" />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.1fr)_minmax(20rem,0.9fr)]">
        <div className="surface-card p-6">
          <div className="overflow-x-auto pb-1">
            <table className="min-w-[1180px] text-left text-sm">
              <thead className="text-slate-500">
                <tr>
                  <th className="pb-4 pr-6 font-medium">Category</th>
                  <th className="pb-4 pr-6 font-medium">User</th>
                  <th className="pb-4 pr-6 font-medium">Lot</th>
                  <th className="pb-4 pr-6 font-medium">Spot</th>
                  <th className="pb-4 pr-6 font-medium">Vehicle</th>
                  <th className="pb-4 pr-6 font-medium">Reason</th>
                  <th className="pb-4 pr-6 font-medium">Status</th>
                  <th className="pb-4 font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {technicalIssues.map((ticket) => (
                  <tr key={ticket.id}>
                    <td className="py-4 pr-6">{ticket.category}</td>
                    <td className="py-4 pr-6">
                      <p className="font-medium text-slate-900">{ticket.userName}</p>
                      <p className="mt-1 text-xs text-slate-500">{ticket.userId}</p>
                    </td>
                    <td className="py-4 pr-6">{ticket.lotName}</td>
                    <td className="py-4 pr-6">{ticket.spotLabel || "-"}</td>
                    <td className="py-4 pr-6">{ticket.vehiclePlate || "-"}</td>
                    <td className="py-4 pr-6">{ticket.systemReason}</td>
                    <td className="py-4 pr-6">
                      <StatusBadge status={ticket.reviewStatus === "approved" ? "available" : ticket.reviewStatus === "denied" ? "denied" : "pending"}>
                        {ticket.reviewStatus}
                      </StatusBadge>
                      {ticket.reviewTime ? (
                        <p className="mt-2 text-xs text-slate-500">{formatDateTime(ticket.reviewTime)}</p>
                      ) : null}
                    </td>
                    <td className="py-4">
                      {ticket.reviewStatus === "pending review" || ticket.reviewStatus === "manual intervention required" ? (
                        <div className="flex flex-wrap gap-2">
                          <Button variant="secondary" onClick={() => reviewTechnicalIssue({ ticketId: ticket.id, decision: "approve" })}>
                            Approve
                          </Button>
                          <Button variant="secondary" onClick={() => reviewTechnicalIssue({ ticketId: ticket.id, decision: "deny" })}>
                            Deny
                          </Button>
                          <Button variant="secondary" onClick={() => reviewTechnicalIssue({ ticketId: ticket.id, decision: "manual" })}>
                            Hold
                          </Button>
                        </div>
                      ) : (
                        <span className="text-slate-400">Closed</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="space-y-6">
          {highlightedTicket ? (
            <div className="surface-card p-6">
              <h2 className="text-xl font-semibold text-slate-900">Review summary</h2>
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <div className="panel-muted p-4">
                  <p className="text-sm text-slate-500">Category</p>
                  <p className="mt-2 text-base font-semibold text-slate-900">{highlightedTicket.category}</p>
                </div>
                <div className="panel-muted p-4">
                  <p className="text-sm text-slate-500">Review status</p>
                  <p className="mt-2 text-base font-semibold text-slate-900">{highlightedTicket.reviewStatus}</p>
                </div>
                <div className="panel-muted p-4">
                  <p className="text-sm text-slate-500">User</p>
                  <p className="mt-2 text-base font-semibold text-slate-900">{highlightedTicket.userName}</p>
                </div>
                <div className="panel-muted p-4">
                  <p className="text-sm text-slate-500">Lot / Spot</p>
                  <p className="mt-2 text-base font-semibold text-slate-900">
                    {highlightedTicket.lotName} / {highlightedTicket.spotLabel || "-"}
                  </p>
                </div>
              </div>
            </div>
          ) : null}

          {highlightedTicket ? (
            <FeeBreakdownCard
              title="Fee preview"
              data={{
                checkInTime: highlightedTicket.checkInTime,
                checkOutTime: highlightedTicket.attemptedCheckOutTime,
                duration: estimatedMinutes ? formatDurationFromMinutes(estimatedMinutes) : "-",
                formula:
                  relatedSession?.role === "guest"
                    ? "Guest hourly"
                    : relatedSession?.role === "staff"
                      ? "Staff hourly"
                      : relatedSession?.role === "student"
                        ? "Student hourly"
                        : "Technical review",
                baseFee: estimatedBaseFee,
                extraFee: 0,
                penaltyFee: estimatedPenaltyFee,
                adjustmentFee: estimatedAdjustmentFee,
                lineItems: [
                  estimatedBaseFee
                    ? { category: "base", label: "Session fee", amount: estimatedBaseFee }
                    : null,
                  estimatedPenaltyFee
                    ? { category: "penalty", label: "Lost ticket penalty", amount: estimatedPenaltyFee }
                    : null,
                  estimatedAdjustmentFee
                    ? { category: "adjustment", label: "Technical adjustment", amount: estimatedAdjustmentFee }
                    : null,
                ].filter(Boolean),
                finalTotal: estimatedBaseFee + estimatedPenaltyFee + estimatedAdjustmentFee,
              }}
            />
          ) : null}
        </div>
      </div>
    </div>
  );
}
