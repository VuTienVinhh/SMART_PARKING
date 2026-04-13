import { useState } from "react";
import { CampusMap } from "../components/CampusMap";
import { PageHeader } from "../components/PageHeader";
import { useAuth } from "../context/AuthContext";
import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "../components/Button";
import { StatusBadge } from "../components/StatusBadge";
import { useAppData } from "../context/AppStore";
import { canAccessLot } from "../utils/access";

export function CampusMapPage() {
  const { currentUser } = useAuth();
  const { parkingLotsById } = useAppData();
  const [selectedLotId, setSelectedLotId] = useState(null);
  const detailRef = useRef(null);
  const selectedLot = selectedLotId ? parkingLotsById[selectedLotId] : null;
  const allowed = selectedLot ? canAccessLot(currentUser, selectedLot) : false;

  useEffect(() => {
    if (!selectedLotId) {
      return undefined;
    }

    function handlePointerDown(event) {
      const insideMarker = event.target.closest?.("[data-map-marker='true']");
      const insideDetail = detailRef.current?.contains(event.target);

      if (!insideMarker && !insideDetail) {
        setSelectedLotId(null);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [selectedLotId]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Campus Map"
        title="HCMUT parking map"
      />

      <div className={`grid gap-6 ${selectedLot ? "xl:grid-cols-[minmax(0,1.45fr)_minmax(22rem,0.75fr)]" : ""}`}>
        <CampusMap
          currentUser={currentUser}
          selectedLotId={selectedLotId}
          onSelectLot={setSelectedLotId}
          showPopup={false}
        />

        {selectedLot ? (
          <aside ref={detailRef} data-map-detail="true" className="surface-card h-fit min-w-0 p-6">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-brand-700">
                  Selected lot
                </p>
                <h2 className="mt-2 break-words text-2xl font-semibold leading-tight text-slate-900">{selectedLot.name}</h2>
                <p className="mt-1 break-words text-sm leading-6 text-slate-500">{selectedLot.locationHint}</p>
              </div>
              <button
                type="button"
                aria-label="Close parking lot details"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 transition hover:bg-slate-50 hover:text-slate-700"
                onClick={() => setSelectedLotId(null)}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge className="max-w-full" status={allowed ? selectedLot.status : "denied"}>
                  {allowed ? selectedLot.statusLabel : "Staff Only"}
                </StatusBadge>
                {selectedLot.reservedSlots ? (
                  <StatusBadge status="reserved">{selectedLot.reservedSlots} Reserved</StatusBadge>
                ) : null}
                {selectedLot.isCurrentUserLot ? (
                  <StatusBadge status="parked">Your vehicle is here</StatusBadge>
                ) : null}
              </div>
              <span className="break-words text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">
                {selectedLot.accessLabel}
              </span>
            </div>

            <div className="mt-5 grid gap-3 text-sm sm:grid-cols-3">
              <div className="panel-muted min-w-0 p-3 text-center">
                <p className="text-slate-400">Occupied</p>
                <p className="mt-1 text-lg font-semibold text-slate-900">
                  {selectedLot.occupiedSlots}
                </p>
              </div>
              <div className="panel-muted min-w-0 p-3 text-center">
                <p className="text-slate-400">Available</p>
                <p className="mt-1 text-lg font-semibold text-emerald-700">
                  {selectedLot.availableSlots}
                </p>
              </div>
              <div className="panel-muted min-w-0 p-3 text-center">
                <p className="text-slate-400">Sensors</p>
                <p className="mt-1 text-lg font-semibold text-slate-900">
                  {selectedLot.sensorSummary.activeCount}/{selectedLot.sensorSummary.totalCount}
                </p>
              </div>
            </div>

            <div className="mt-5 rounded-3xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-sm font-semibold text-slate-900">Sensor monitoring summary</p>
              <p className="mt-2 break-words text-sm leading-6 text-slate-500">{selectedLot.sensorSummary.summary}</p>
              <p className="mt-3 text-xs uppercase tracking-[0.2em] text-slate-400">
                Access level - {selectedLot.accessLabel}
              </p>
            </div>

            <div className="mt-5">
              <Link to={`/lots/${selectedLot.id}`}>
                <Button className="w-full">
                  {allowed ? "View lot details" : "View parking slots"}
                </Button>
              </Link>
            </div>
          </aside>
        ) : null}
      </div>
    </div>
  );
}

