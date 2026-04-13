import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { Link } from "react-router-dom";
import { useAppData } from "../context/AppStore";
import { canAccessLot } from "../utils/access";
import { StatusBadge } from "./StatusBadge";

const MAP_IMAGE_SRC = "/images/hcmut-campus-map.png";
const MAP_WIDTH = 1296;
const MAP_HEIGHT = 871;

const lotZones = {
  p1: {
    ellipse: { cx: 0.233, cy: 0.285, rx: 0.048, ry: 0.036 },
    label: { x: 0.233, y: 0.286 },
    anchor: { x: 0.2816, y: 0.2824 },
    bubble: { x: 0.304, y: 0.15 },
  },
  p2: {
    ellipse: { cx: 0.667, cy: 0.507, rx: 0.073, ry: 0.04 },
    label: { x: 0.6685, y: 0.5095 },
    anchor: { x: 0.7415, y: 0.5121 },
    bubble: { x: 0.688, y: 0.58 },
  },
  p3: {
    ellipse: { cx: 0.768, cy: 0.296, rx: 0.061, ry: 0.028 },
    label: { x: 0.7685, y: 0.2962 },
    anchor: { x: 0.838, y: 0.2962 },
    bubble: { x: 0.788, y: 0.15 },
  },
};

function scalePoint(point) {
  return {
    x: point.x * MAP_WIDTH,
    y: point.y * MAP_HEIGHT,
  };
}

function ParkingBubble({ lotId, lot, isRestricted, onClose }) {
  const zone = lotZones[lotId];
  const anchor = scalePoint(zone.anchor);
  const bubble = scalePoint(zone.bubble);

  return (
    <g data-map-popup="true">
      <path
        d={`M ${anchor.x} ${anchor.y} C ${anchor.x + 18} ${anchor.y - 10}, ${bubble.x - 16} ${bubble.y + 52}, ${bubble.x} ${bubble.y + 72}`}
        fill="none"
        stroke={isRestricted ? "#94a3b8" : "#2563eb"}
        strokeDasharray="6 6"
        strokeWidth="2.5"
      />

      <foreignObject x={bubble.x} y={bubble.y} width="296" height="206">
        <div
          data-map-popup="true"
          className="h-full min-w-0 rounded-[26px] border border-slate-200 bg-white/96 p-4 shadow-soft backdrop-blur"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-700">
                {lot.name}
              </p>
              <p className="mt-1 break-words text-sm leading-5 text-slate-500">{lot.accessLabel}</p>
            </div>
            <div className="flex items-start gap-2">
              <div className="flex flex-wrap items-start justify-end gap-2">
                {lot.isCurrentUserLot ? (
                  <StatusBadge className="shrink-0" status="parked">
                    Your vehicle
                  </StatusBadge>
                ) : null}
                {lot.reservedSlots ? (
                  <StatusBadge className="shrink-0" status="reserved">
                    {lot.reservedSlots} Reserved
                  </StatusBadge>
                ) : null}
                <StatusBadge className="shrink-0" status={isRestricted ? "denied" : lot.status}>
                  {isRestricted ? "Restricted" : lot.statusLabel}
                </StatusBadge>
              </div>
              <button
                type="button"
                data-map-popup="true"
                aria-label="Close parking popup"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white/90 text-slate-500 transition hover:bg-slate-50 hover:text-slate-700"
                onClick={onClose}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-4 gap-2 text-xs">
            <div className="rounded-2xl bg-slate-50 p-2 text-center">
              <p className="text-slate-400">Occ</p>
              <p className="mt-1 text-sm font-semibold text-slate-900">{lot.occupiedSlots}</p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-2 text-center">
              <p className="text-slate-400">Avail</p>
              <p className="mt-1 text-sm font-semibold text-emerald-700">{lot.availableSlots}</p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-2 text-center">
              <p className="text-slate-400">Resv</p>
              <p className="mt-1 text-sm font-semibold text-yellow-700">{lot.reservedSlots}</p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-2 text-center">
              <p className="text-slate-400">Sensors</p>
              <p className="mt-1 text-sm font-semibold text-slate-900">
                {lot.sensorSummary.activeCount}/{lot.sensorSummary.totalCount}
              </p>
            </div>
          </div>

          <div className="mt-3 space-y-3">
            <p className="min-w-0 break-words text-[11px] leading-4 text-slate-500">
              {isRestricted ? "Staff permit required for this lot." : lot.sensorSummary.summary}
            </p>
            {!isRestricted ? (
              <Link
                className="inline-flex min-h-[38px] flex-wrap items-center justify-center rounded-xl bg-brand-900 px-3 py-2 text-center text-xs font-semibold leading-4 text-white transition hover:bg-brand-800"
                to={`/lots/${lot.id}`}
              >
                View lot details
              </Link>
            ) : (
              <span className="text-xs font-semibold text-slate-400">Locked</span>
            )}
          </div>
        </div>
      </foreignObject>
    </g>
  );
}

function MapFallback() {
  return (
    <div className="flex aspect-[1296/871] items-center justify-center rounded-[28px] border border-dashed border-slate-300 bg-slate-50 px-8 text-center">
      <div className="max-w-xl">
        <p className="text-sm font-semibold uppercase tracking-[0.24em] text-brand-700">
          Map unavailable
        </p>
        <h3 className="mt-3 text-2xl font-semibold text-slate-900">Image not found</h3>
        <p className="mt-3 text-sm text-slate-500">Add /public/images/hcmut-campus-map.png.</p>
      </div>
    </div>
  );
}

export function CampusMap({
  selectedLotId,
  onSelectLot,
  currentUser,
  showPopup = true,
}) {
  const { parkingLotsById } = useAppData();
  const [imageReady, setImageReady] = useState(false);
  const [imageError, setImageError] = useState(false);
  const mapRef = useRef(null);

  useEffect(() => {
    let mounted = true;
    const image = new window.Image();

    image.onload = () => {
      if (mounted) {
        setImageReady(true);
        setImageError(false);
      }
    };

    image.onerror = () => {
      if (mounted) {
        setImageReady(false);
        setImageError(true);
      }
    };

    image.src = MAP_IMAGE_SRC;

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!showPopup || !selectedLotId) {
      return undefined;
    }

    function handlePointerDown(event) {
      if (!mapRef.current?.contains(event.target)) {
        onSelectLot(null);
        return;
      }

      const insideMarker = event.target.closest?.("[data-map-marker='true']");
      const insidePopup = event.target.closest?.("[data-map-popup='true']");

      if (!insideMarker && !insidePopup) {
        onSelectLot(null);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [onSelectLot, selectedLotId, showPopup]);

  return (
    <div className="surface-card overflow-hidden">
      <div className="border-b border-slate-200 px-6 py-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-brand-700">Campus Map</p>
            <h3 className="mt-1 text-xl font-semibold text-slate-900">HCMUT Parking</h3>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <StatusBadge status="parked">Your vehicle</StatusBadge>
            <StatusBadge status="reserved">Reserved</StatusBadge>
            <StatusBadge status="available">Available</StatusBadge>
            <StatusBadge status="limited">Limited</StatusBadge>
            <StatusBadge status="full">Full</StatusBadge>
          </div>
        </div>
      </div>

      <div className="overflow-x-auto bg-[linear-gradient(180deg,#e2e8f0_0%,#f8fafc_100%)] p-4">
        {imageError ? (
          <MapFallback />
        ) : (
          <div
            ref={mapRef}
            className="relative mx-auto min-w-[960px] max-w-[1320px] overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-soft"
          >
            {!imageReady ? (
              <div className="absolute inset-0 z-10 animate-pulse bg-slate-100" />
            ) : null}

            <div className="relative aspect-[1296/871]">
              <img
                alt="Uploaded HCMUT campus map with smart parking lot overlays"
                className="absolute inset-0 h-full w-full object-contain"
                src={MAP_IMAGE_SRC}
                onLoad={() => setImageReady(true)}
                onError={() => {
                  setImageReady(false);
                  setImageError(true);
                }}
              />

              <svg
                viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
                className="absolute inset-0 h-full w-full"
                role="img"
                aria-label="Interactive parking lot overlays on the uploaded HCMUT campus map"
              >
                <title>Interactive parking lot overlays on the uploaded HCMUT campus map</title>

                {Object.entries(lotZones).map(([lotId, zone]) => {
                  const lot = parkingLotsById[lotId];
                  const restricted = !canAccessLot(currentUser, lot);
                  const selected = selectedLotId === lotId;
                  const label = scalePoint(zone.label);
                  const ellipse = scalePoint({
                    x: zone.ellipse.cx,
                    y: zone.ellipse.cy,
                  });
                  const radiusX = zone.ellipse.rx * MAP_WIDTH;
                  const radiusY = zone.ellipse.ry * MAP_HEIGHT;
                  const tone = restricted
                    ? "#94a3b8"
                    : lot.isCurrentUserLot
                      ? "#10b981"
                      : lot.reservedSlots > 0
                        ? "#facc15"
                        : lot.status === "limited"
                      ? "#f59e0b"
                      : lot.availableSlots === 0
                        ? "#ef4444"
                        : "#22c55e";

                  return (
                    <g
                      key={lotId}
                      data-map-marker="true"
                      onClick={() => onSelectLot(lotId)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          onSelectLot(lotId);
                        }
                      }}
                    >
                      <ellipse
                        cx={ellipse.x}
                        cy={ellipse.y}
                        rx={radiusX + 10}
                        ry={radiusY + 8}
                        fill={tone}
                        fillOpacity={selected ? 0.08 : 0.04}
                        className="transition"
                      />
                      <ellipse
                        data-map-marker="true"
                        cx={ellipse.x}
                        cy={ellipse.y}
                        rx={radiusX}
                        ry={radiusY}
                        fill={tone}
                        fillOpacity={selected ? 0.16 : 0.08}
                        stroke={selected ? "#0b1f4f" : tone}
                        strokeWidth={selected ? 4 : 2.75}
                        strokeLinejoin="round"
                        strokeLinecap="round"
                        className="cursor-pointer transition"
                      />

                      <g pointerEvents="none">
                        <rect
                          x={label.x - 44}
                          y={label.y - 22}
                          width="88"
                          height="36"
                          rx="18"
                          fill="rgba(255,255,255,0.9)"
                          stroke={selected ? "#0b1f4f" : tone}
                          strokeWidth="1.5"
                        />
                        <text
                          x={label.x}
                          y={label.y + 6}
                          fontSize="18"
                          fontWeight="800"
                          textAnchor="middle"
                          fill="#0f172a"
                        >
                          {lotId.toUpperCase()}
                        </text>
                      </g>
                    </g>
                  );
                })}

                {showPopup && selectedLotId ? (
                  <ParkingBubble
                    lotId={selectedLotId}
                    lot={parkingLotsById[selectedLotId]}
                    isRestricted={!canAccessLot(currentUser, parkingLotsById[selectedLotId])}
                    onClose={() => onSelectLot(null)}
                  />
                ) : null}
              </svg>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
