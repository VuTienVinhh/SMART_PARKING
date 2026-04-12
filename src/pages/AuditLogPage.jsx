import { useMemo, useState } from "react";
import { PageHeader } from "../components/PageHeader";
import { useAppData } from "../context/AppStore";
import { formatDateTime } from "../utils/date";

export function AuditLogPage() {
  const { auditLogs } = useAppData();
  const [query, setQuery] = useState("");

  const filtered = useMemo(
    () =>
      auditLogs.filter((item) =>
        `${item.user} ${item.role} ${item.action} ${item.targetLot} ${item.reason ?? ""} ${item.result}`
          .toLowerCase()
          .includes(query.toLowerCase()),
      ),
    [auditLogs, query],
  );

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Audit Log" title="Audit log" />

      <div className="surface-card p-6">
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-brand-400"
          placeholder="Search audit log"
        />

        <div className="mt-6 overflow-x-auto pb-1">
          <table className="min-w-[1180px] text-left text-sm">
            <thead className="text-slate-500">
              <tr>
                <th className="pb-4 pr-6 font-medium">User</th>
                <th className="pb-4 pr-6 font-medium">Role</th>
                <th className="pb-4 pr-6 font-medium">Action</th>
                <th className="pb-4 pr-6 font-medium">Target</th>
                <th className="pb-4 pr-6 font-medium">Reason</th>
                <th className="pb-4 pr-6 font-medium">Result</th>
                <th className="pb-4 font-medium">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filtered.map((item) => (
                <tr key={item.id}>
                  <td className="py-4 pr-6">{item.user}</td>
                  <td className="py-4 pr-6 whitespace-nowrap">{item.role}</td>
                  <td className="py-4 pr-6">{item.action}</td>
                  <td className="py-4 pr-6">{item.targetLot}</td>
                  <td className="py-4 pr-6">{item.reason ?? "-"}</td>
                  <td className="py-4 pr-6">{item.result}</td>
                  <td className="py-4 whitespace-nowrap">{formatDateTime(item.timestamp)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
