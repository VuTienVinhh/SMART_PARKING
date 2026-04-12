import { Link } from "react-router-dom";
import { Button } from "../components/Button";
import { PageHeader } from "../components/PageHeader";
import { StatusBadge } from "../components/StatusBadge";
import { useAppData } from "../context/AppStore";
import { formatDateTime } from "../utils/date";

export function SensorIssuesPage() {
  const { clearSensorFault, sensorIssues } = useAppData();

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Sensor Issues" title="Sensor issues" />

      <div className="grid gap-4">
        {sensorIssues.map((issue) => (
          <div key={issue.id} className="surface-card p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-lg font-semibold text-slate-900">
                  {issue.lotName} / {issue.spotLabel}
                </p>
                <p className="mt-2 text-sm text-slate-500">{issue.reason}</p>
                <p className="mt-2 text-sm text-slate-500">
                  {issue.flaggedBy} / {formatDateTime(issue.flaggedAt)}
                </p>
              </div>
              <StatusBadge status="fault">{issue.status}</StatusBadge>
            </div>

            {issue.occupant ? (
              <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
                Occupant: <span className="font-semibold text-slate-900">{issue.occupant.name}</span>
              </div>
            ) : null}

            <div className="mt-4 flex flex-wrap gap-3">
              <Button variant="secondary" onClick={() => clearSensorFault({ lotId: issue.lotId, spotId: issue.spotId })}>
                Clear fault
              </Button>
              <Link to={`/lots/${issue.lotId}`}>
                <Button variant="secondary">Open lot details</Button>
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
