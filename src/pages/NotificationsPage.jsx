import { BellRing } from "lucide-react";
import { Button } from "../components/Button";
import { PageHeader } from "../components/PageHeader";
import { useAppData } from "../context/AppStore";
import { useAuth } from "../context/AuthContext";
import { formatDateTime } from "../utils/date";

export function NotificationsPage() {
  const { currentUser } = useAuth();
  const { markNotificationRead, notificationState } = useAppData();

  const visibleNotifications = notificationState.filter(
    (item) => item.targetRole === "all" || item.targetRole === currentUser.role || currentUser.role === "admin",
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Notifications"
        title="Notifications"
      />

      <div className="grid gap-4">
        {visibleNotifications.map((item) => (
          <div
            key={item.id}
            className={`surface-card p-5 ${item.isRead ? "opacity-80" : "ring-1 ring-brand-200"}`}
          >
            <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
              <div className="flex min-w-0 items-start gap-4">
                <div className="rounded-2xl bg-brand-50 p-3 text-brand-900">
                  <BellRing className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-700">
                    {item.type}
                  </p>
                  <h3 className="mt-1 break-words text-lg font-semibold text-slate-900">{item.title}</h3>
                  <p className="mt-2 break-words text-sm leading-6 text-slate-500">{item.message}</p>
                  <p className="mt-3 text-xs uppercase tracking-[0.2em] text-slate-400">
                    {formatDateTime(item.createdAt)}
                  </p>
                </div>
              </div>

              {!item.isRead ? (
                <Button variant="secondary" onClick={() => markNotificationRead(item.id)}>
                  Mark as read
                </Button>
              ) : (
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-500">
                  Read
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
