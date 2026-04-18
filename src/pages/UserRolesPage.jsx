import { useMemo, useState } from "react";
import { Button } from "../components/Button";
import { EmptyState } from "../components/EmptyState";
import { PageHeader } from "../components/PageHeader";
import { StatusBadge } from "../components/StatusBadge";
import { useAppData } from "../context/AppStore";
import { getRoleLabel } from "../utils/access";

const roleOptions = ["student", "staff", "guest", "admin"];

export function UserRolesPage() {
  const {
    bulkUpdateUserRoles,
    getUserDirectory,
    toggleUserActive,
    updateUserRole,
  } = useAppData();
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkRole, setBulkRole] = useState("staff");
  const [feedback, setFeedback] = useState(null);

  const users = useMemo(() => getUserDirectory(), [getUserDirectory]);
  const filteredUsers = useMemo(
    () =>
      users.filter((user) => {
        const matchesRole = roleFilter === "all" || user.role === roleFilter;
        const haystack = `${user.name} ${user.code} ${user.email} ${user.cardId ?? ""}`.toLowerCase();
        return matchesRole && haystack.includes(query.toLowerCase());
      }),
    [query, roleFilter, users],
  );

  function toggleSelection(userId) {
    setSelectedIds((current) =>
      current.includes(userId)
        ? current.filter((id) => id !== userId)
        : [...current, userId],
    );
  }

  function handleBulkUpdate() {
    const result = bulkUpdateUserRoles(selectedIds, bulkRole);
    if (result.ok) {
      setSelectedIds([]);
      setFeedback({
        tone: "success",
        message: `${result.updatedCount ?? selectedIds.length} users updated.`,
      });
      return;
    }

    setFeedback({
      tone: "error",
      message:
        result.type === "last_admin"
          ? "At least one active admin must remain."
          : "Bulk update could not be applied.",
    });
  }

  return (
    <div className="space-y-4">
      <PageHeader eyebrow="User Roles" title="User roles" />

      {feedback ? (
        <div
          className={`rounded-2xl border px-4 py-3 text-sm ${
            feedback.tone === "error"
              ? "border-rose-200 bg-rose-50 text-rose-700"
              : "border-emerald-200 bg-emerald-50 text-emerald-700"
          }`}
        >
          {feedback.message}
        </div>
      ) : null}

      <div className="surface-card p-4">
        <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_14rem_14rem_auto]">
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by name, code, email, or card ID"
            className="rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-brand-400"
          />
          <select
            value={roleFilter}
            onChange={(event) => setRoleFilter(event.target.value)}
            className="rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-brand-400"
          >
            <option value="all">All roles</option>
            {roleOptions.map((role) => (
              <option key={role} value={role}>
                {getRoleLabel(role)}
              </option>
            ))}
          </select>
          <select
            value={bulkRole}
            onChange={(event) => setBulkRole(event.target.value)}
            className="rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-brand-400"
          >
            {roleOptions.map((role) => (
              <option key={role} value={role}>
                Set selected to {getRoleLabel(role)}
              </option>
            ))}
          </select>
          <Button onClick={handleBulkUpdate} disabled={!selectedIds.length}>
            Bulk update
          </Button>
        </div>
      </div>

      <div className="surface-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-slate-900">Directory</h2>
          <StatusBadge status="manual">{filteredUsers.length} records</StatusBadge>
        </div>

        {filteredUsers.length ? (
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-[1180px] text-left text-sm">
              <thead className="text-slate-500">
                <tr>
                  <th className="pb-4 pr-4 font-medium">Select</th>
                  <th className="pb-4 pr-6 font-medium">User</th>
                  <th className="pb-4 pr-6 font-medium">Code</th>
                  <th className="pb-4 pr-6 font-medium">Email</th>
                  <th className="pb-4 pr-6 font-medium">Card ID</th>
                  <th className="pb-4 pr-6 font-medium">Role</th>
                  <th className="pb-4 pr-6 font-medium">State</th>
                  <th className="pb-4 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredUsers.map((user) => (
                  <tr key={user.id}>
                    <td className="py-3 pr-4">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(user.id)}
                        onChange={() => toggleSelection(user.id)}
                        className="h-4 w-4 rounded border-slate-300 text-brand-700 focus:ring-brand-500"
                      />
                    </td>
                    <td className="py-3 pr-6">
                      <div>
                        <p className="font-semibold text-slate-900">{user.name}</p>
                        <p className="text-slate-500">{user.vehiclePlate || "-"}</p>
                      </div>
                    </td>
                    <td className="py-3 pr-6 whitespace-nowrap">{user.code}</td>
                    <td className="py-3 pr-6">{user.email}</td>
                    <td className="py-3 pr-6 whitespace-nowrap">{user.cardId || "-"}</td>
                    <td className="py-3 pr-6">
                      <select
                        value={user.role}
                        onChange={(event) => {
                          const result = updateUserRole(user.id, event.target.value);
                          setFeedback({
                            tone: result.ok ? "success" : "error",
                            message: result.ok
                              ? `${user.name} updated to ${getRoleLabel(event.target.value)}.`
                              : result.type === "last_admin"
                                ? "At least one active admin must remain."
                                : "Role update could not be applied.",
                          });
                        }}
                        className="rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-brand-400"
                      >
                        {roleOptions.map((role) => (
                          <option key={role} value={role}>
                            {getRoleLabel(role)}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 pr-6">
                      <StatusBadge status={user.isActive ? "available" : "denied"}>
                        {user.isActive ? "Active" : "Deactivated"}
                      </StatusBadge>
                    </td>
                    <td className="py-3 text-right">
                      <Button
                        variant="secondary"
                        onClick={() => {
                          const result = toggleUserActive(user.id, !user.isActive);
                          setFeedback({
                            tone: result.ok ? "success" : "error",
                            message: result.ok
                              ? `${user.name} ${user.isActive ? "deactivated" : "activated"}.`
                              : result.type === "last_admin"
                                ? "At least one active admin must remain."
                                : "Account state could not be updated.",
                          });
                        }}
                      >
                        {user.isActive ? "Deactivate" : "Activate"}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="mt-4">
            <EmptyState title="No users found" />
          </div>
        )}
      </div>
    </div>
  );
}
