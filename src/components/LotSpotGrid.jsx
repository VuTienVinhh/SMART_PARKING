import { getSpotStatusLabel, getSpotStatusTone } from "../utils/parking";
import { cn } from "../utils/cn";

export function LotSpotGrid({
  spots,
  selectedSpotId,
  onSelectSpot,
  isAdmin = false,
  onOpenOverride,
}) {
  return (
    <div className="surface-card min-w-0 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-lg font-semibold text-slate-900">Parking layout</h3>
        <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs text-slate-500">
          {spots.length} spots
        </div>
      </div>

      <div className="mt-5 grid max-h-[820px] grid-cols-2 gap-3 overflow-y-auto pr-1 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7">
        {spots.map((spot) => {
          const selected = selectedSpotId === spot.id;
          const hasOtherReservation =
            spot.isReservedForAnotherUser || false;
          const isBlocked =
            spot.status === "occupied" ||
            spot.status === "pending" ||
            spot.status === "unavailable";
          const occupantLine = spot.occupant
            ? spot.occupant.vehiclePlate
              ? `${spot.occupant.name} - ${spot.occupant.vehiclePlate}`
              : spot.occupant.name
            : "";
          const sourceLine =
            spot.sensorFault
              ? spot.sensorFault.status
              : spot.reviewLock
                ? "Review locked"
                : spot.override
                  ? "Manual override"
                  : spot.occupant?.source ?? "";
          const helperText =
            spot.isCurrentUserVehicle
              ? "Your vehicle is here"
              : spot.status === "reserved"
              ? spot.isCurrentUserReservation
                ? "Reserved by you"
                : spot.reservedByUserName
                  ? `Reserved for ${spot.reservedByUserName}`
                  : "Reserved"
              : spot.status === "pending"
                ? "Temporarily held"
                : spot.status === "unavailable"
                  ? "Blocked by admin"
                  : hasOtherReservation
                    ? "Reservation limit reached"
                    : spot.status === "available"
                      ? isAdmin
                        ? "Select to manage"
                        : "Tap to reserve"
                      : "In use";

          return (
            <div
              key={spot.id}
              className={cn(
                "min-w-0 rounded-2xl border border-white p-3 ring-1 transition duration-200 hover:-translate-y-0.5 hover:shadow-md",
                spot.isCurrentUserVehicle ? getSpotStatusTone("mine") : getSpotStatusTone(spot.status),
                selected
                  ? spot.isCurrentUserVehicle
                    ? "ring-2 ring-emerald-600"
                    : "ring-2 ring-brand-500"
                  : "ring-transparent",
                hasOtherReservation ? "opacity-90" : "",
                isBlocked ? "shadow-inner" : "",
                spot.isCurrentUserVehicle ? "shadow-[0_0_0_1px_rgba(16,185,129,0.25)]" : "",
              )}
            >
              <button
                type="button"
                onClick={() => onSelectSpot(spot)}
                className="w-full min-w-0 text-left"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="break-words text-xs font-semibold uppercase tracking-[0.18em]">{spot.label}</p>
                  <div className="flex flex-wrap justify-end gap-1">
                    {spot.sensorFault ? (
                      <span className="rounded-full bg-white/85 px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-rose-700">
                        Fault
                      </span>
                    ) : null}
                    {spot.reviewLock ? (
                      <span className="rounded-full bg-white/85 px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-amber-700">
                        Review
                      </span>
                    ) : null}
                    {spot.override ? (
                      <span className="rounded-full bg-white/85 px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-brand-800">
                        Manual
                      </span>
                    ) : null}
                    {spot.isCurrentUserVehicle ? (
                      <span className="rounded-full bg-white/90 px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-emerald-700">
                        Your vehicle
                      </span>
                    ) : null}
                  </div>
                </div>
                <p className="mt-2 break-words text-sm font-semibold">{getSpotStatusLabel(spot.status)}</p>
                <p className="mt-1 break-words text-xs leading-5">{helperText}</p>
                {occupantLine ? (
                  <p className="mt-2 break-words text-xs font-medium leading-5">{occupantLine}</p>
                ) : null}
                {sourceLine ? (
                  <p className="mt-1 break-words text-[11px] leading-5 opacity-80">{sourceLine}</p>
                ) : null}
              </button>

              {isAdmin ? (
                <button
                  type="button"
                  onClick={() => onOpenOverride?.(spot)}
                  className="mt-3 inline-flex min-h-[34px] w-full items-center justify-center rounded-xl border border-white/70 bg-white/70 px-3 py-2 text-center text-xs font-semibold text-slate-700 transition hover:bg-white"
                >
                  Override status
                </button>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
