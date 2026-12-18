"use client";

import createGlobe from "cobe";
import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Globe2, MapPin } from "lucide-react";

export interface GlobeCityNode {
  id: string;
  city: string;
  country: string;
  niche: string;
  presetId: string;
  coords: [number, number];
  dial: string;
  sampleBiz: string;
  sampleEmail: string;
  sampleScore: number;
}

export const GLOBE_NODES: GlobeCityNode[] = [
  {
    id: "austin",
    city: "Austin",
    country: "United States",
    niche: "Restaurants & Dining",
    presetId: "austin-restaurants",
    coords: [30.2672, -97.7431],
    dial: "+1",
    sampleBiz: "Bouldin Creek Cafe",
    sampleEmail: "info@bouldincreek.com",
    sampleScore: 86,
  },
  {
    id: "london",
    city: "London",
    country: "United Kingdom",
    niche: "Dental Clinics",
    presetId: "london-dental",
    coords: [51.5072, -0.1276],
    dial: "+44",
    sampleBiz: "Soho Smile Studio",
    sampleEmail: "appointments@sohosmile.co.uk",
    sampleScore: 92,
  },
  {
    id: "dubai",
    city: "Dubai",
    country: "UAE",
    niche: "Boutique Hotels",
    presetId: "dubai-hotels",
    coords: [25.2048, 55.2708],
    dial: "+971",
    sampleBiz: "XVA Art Hotel",
    sampleEmail: "stay@xvahotel.com",
    sampleScore: 89,
  },
  {
    id: "bengaluru",
    city: "Bengaluru",
    country: "India",
    niche: "Cafes & Bakeries",
    presetId: "bengaluru-cafes",
    coords: [12.9716, 77.5946],
    dial: "+91",
    sampleBiz: "Third Wave Indiranagar",
    sampleEmail: "hello@thirdwave.in",
    sampleScore: 88,
  },
];

function locationToAngles(lat: number, lon: number): [number, number] {
  return [
    Math.PI - ((lon * Math.PI) / 180 - Math.PI / 2),
    (lat * Math.PI) / 180,
  ];
}

interface InteractiveGlobe3DProps {
  selectedCityId: string;
  onSelectCity: (node: GlobeCityNode) => void;
}

export function InteractiveGlobe3D({
  selectedCityId,
  onSelectCity,
}: InteractiveGlobe3DProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerInteracting = useRef<number | null>(null);
  const pointerInteractionMovement = useRef(0);
  const targetFocusRef = useRef<[number, number]>(
    locationToAngles(GLOBE_NODES[0].coords[0], GLOBE_NODES[0].coords[1])
  );
  const [dragging, setDragging] = useState(false);

  const activeNode =
    GLOBE_NODES.find((n) => n.id === selectedCityId) || GLOBE_NODES[0];

  useEffect(() => {
    targetFocusRef.current = locationToAngles(
      activeNode.coords[0],
      activeNode.coords[1]
    );
  }, [activeNode]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let currentPhi = targetFocusRef.current[0];
    let currentTheta = targetFocusRef.current[1];
    let autoSpin = 0;
    let width = 0;

    const onResize = () => {
      if (canvas) {
        width = canvas.offsetWidth;
      }
    };
    window.addEventListener("resize", onResize);
    onResize();

    const globe = createGlobe(canvas, {
      devicePixelRatio: Math.min(window.devicePixelRatio || 1, 2),
      width: (width || 520) * 2,
      height: (width || 520) * 2,
      phi: currentPhi,
      theta: currentTheta,
      dark: 0,
      diffuse: 1.2,
      mapSamples: 16000,
      mapBrightness: 5.5,
      baseColor: [0.96, 0.96, 0.94],
      markerColor: [0.04, 0.62, 0.43],
      glowColor: [0.9, 0.95, 0.93],
      arcColor: [0.1, 0.45, 0.88],
      arcWidth: 0.45,
      arcHeight: 0.28,
      markerElevation: 0.04,
      markers: [
        ...GLOBE_NODES.map((n) => ({
          location: n.coords,
          size: n.id === selectedCityId ? 0.085 : 0.045,
        })),
        { location: [40.7128, -74.006], size: 0.04 },
        { location: [35.6762, 139.6503], size: 0.04 },
        { location: [1.3521, 103.8198], size: 0.04 },
      ],
      arcs: [
        { from: GLOBE_NODES[0].coords, to: GLOBE_NODES[1].coords },
        { from: GLOBE_NODES[1].coords, to: GLOBE_NODES[2].coords },
        { from: GLOBE_NODES[2].coords, to: GLOBE_NODES[3].coords },
        { from: GLOBE_NODES[3].coords, to: [35.6762, 139.6503] },
        { from: GLOBE_NODES[0].coords, to: [40.7128, -74.006] },
      ],
    });

    let rafId = 0;
    const animate = () => {
      if (pointerInteracting.current === null) {
        autoSpin += 0.002;
      }
      const [targetPhi, targetTheta] = targetFocusRef.current;
      const desiredPhi = targetPhi + autoSpin + pointerInteractionMovement.current;
      currentPhi += (desiredPhi - currentPhi) * 0.08;
      currentTheta += (targetTheta * 0.6 - currentTheta) * 0.08;

      const size = (canvas.offsetWidth || 520) * 2;
      globe.update({
        phi: currentPhi,
        theta: currentTheta,
        width: size,
        height: size,
      });
      rafId = requestAnimationFrame(animate);
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      globe.destroy();
    };
  }, [selectedCityId]);

  return (
    <div className="relative flex flex-col items-center justify-center overflow-hidden">
      {/* Soft luminous mint halo behind light 3D globe */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute h-[260px] w-[260px] rounded-full opacity-70 blur-[70px] sm:h-[400px] sm:w-[400px] sm:blur-[80px]"
        style={{
          background:
            "radial-gradient(circle, rgba(16,185,129,0.16) 0%, rgba(37,99,235,0.08) 50%, transparent 75%)",
        }}
      />

      {/* Interactive WebGL Canvas */}
      <div className="relative aspect-square w-full max-w-[330px] sm:max-w-[490px]">
        <canvas
          ref={canvasRef}
          onPointerDown={(e) => {
            pointerInteracting.current =
              e.clientX - pointerInteractionMovement.current;
            setDragging(true);
          }}
          onPointerUp={() => {
            pointerInteracting.current = null;
            setDragging(false);
          }}
          onPointerOut={() => {
            pointerInteracting.current = null;
            setDragging(false);
          }}
          onPointerMove={(e) => {
            if (pointerInteracting.current !== null) {
              const delta = e.clientX - pointerInteracting.current;
              pointerInteractionMovement.current = delta * 0.008;
            }
          }}
          className={`h-full w-full select-none ${
            dragging ? "cursor-grabbing" : "cursor-grab"
          }`}
          style={{ contain: "layout paint size" }}
        />

        {/* Floating Top-Left Coordinate Pill */}
        <div className="pointer-events-none absolute left-2 top-6 hidden rounded-xl border border-[#E4E1D8] bg-white/92 px-3 py-2 shadow-sm backdrop-blur-md sm:block">
          <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold text-emerald-700">
            <Globe2 className="h-3 w-3" />
            DRAG TO ROTATE 3D GLOBE
          </div>
          <div className="mt-0.5 font-mono text-[11px] font-medium text-[#111216]">
            {activeNode.coords[0].toFixed(2)}° N · {activeNode.coords[1].toFixed(2)}° E
          </div>
        </div>

        {/* Floating Bottom-Right Live Lead Beacon Card */}
        <div className="hidden sm:block sm:absolute sm:bottom-4 sm:right-2 sm:w-[290px]">
          <div className="rounded-2xl border border-[#E4E1D8] bg-white/95 p-3.5 shadow-[0_18px_40px_-12px_rgba(17,18,22,0.18)] backdrop-blur-md">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold uppercase text-emerald-700">
                <CheckCircle2 className="h-3 w-3" />
                {activeNode.city} · {activeNode.dial}
              </span>
              <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-800">
                {activeNode.sampleScore}/100
              </span>
            </div>
            <p className="mt-1.5 text-[14px] font-bold text-[#111216]">
              {activeNode.sampleBiz}
            </p>
            <p className="truncate font-mono text-[11px] text-blue-700">
              {activeNode.sampleEmail}
            </p>
          </div>
        </div>
      </div>

      {/* Mobile Lead Beacon Card below Globe so globe stays unobstructed */}
      <div className="mb-3 w-full max-w-[330px] sm:hidden">
        <div className="rounded-2xl border border-[#E4E1D8] bg-white p-3.5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold uppercase text-emerald-700">
              <CheckCircle2 className="h-3 w-3" />
              {activeNode.city} · {activeNode.dial}
            </span>
            <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-800">
              {activeNode.sampleScore}/100
            </span>
          </div>
          <p className="mt-1 text-[13.5px] font-bold text-[#111216]">
            {activeNode.sampleBiz}
          </p>
          <p className="truncate font-mono text-[11px] text-blue-700">
            {activeNode.sampleEmail}
          </p>
        </div>
      </div>

      {/* City Focus Selector Pills */}
      <div className="relative z-10 mt-2 flex flex-wrap items-center justify-center gap-1.5">
        {GLOBE_NODES.map((node) => {
          const active = node.id === activeNode.id;
          return (
            <button
              key={node.id}
              type="button"
              onClick={() => onSelectCity(node)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[11px] font-medium transition-all ${
                active
                  ? "border-emerald-600 bg-emerald-600 text-white shadow-sm"
                  : "border-[#E4E1D8] bg-white text-[#4B4F5C] hover:border-[#111216] hover:text-[#111216]"
              }`}
            >
              <MapPin className="h-3 w-3" />
              {node.city}
            </button>
          );
        })}
      </div>
    </div>
  );
}
