"use client";

import createGlobe from "cobe";
import { useEffect, useRef, useState } from "react";
import { Mail, MapPin, Phone } from "lucide-react";
import { ScoreRing } from "./home/scenes";

export interface GlobeCityNode {
  id: string;
  city: string;
  country: string;
  niche: string;
  presetId: string;
  coords: [number, number];
  dial: string;
  sampleBiz: string;
  sampleContact: string;
  sampleScore: number;
  missing: string;
  offer: string;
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
    sampleBiz: "Juniper Table",
    sampleContact: "+1 512-555-0101",
    sampleScore: 69,
    missing: "No online booking",
    offer: "A booking page",
  },
  {
    id: "london",
    city: "London",
    country: "United Kingdom",
    niche: "Dental Clinics",
    presetId: "london-dental",
    coords: [51.5072, -0.1276],
    dial: "+44",
    sampleBiz: "Example Dental Studio",
    sampleContact: "+44 20 7946 0018",
    sampleScore: 74,
    missing: "Not set up for phones",
    offer: "A mobile redesign",
  },
  {
    id: "dubai",
    city: "Dubai",
    country: "UAE",
    niche: "Boutique Hotels",
    presetId: "dubai-hotels",
    coords: [25.2048, 55.2708],
    dial: "+971",
    sampleBiz: "Example Courtyard Hotel",
    sampleContact: "hello@hotel.example.com",
    sampleScore: 71,
    missing: "Opens without the secure padlock",
    offer: "A secure website",
  },
  {
    id: "bengaluru",
    city: "Bengaluru",
    country: "India",
    niche: "Cafes & Bakeries",
    presetId: "bengaluru-cafes",
    coords: [12.9716, 77.5946],
    dial: "+91",
    sampleBiz: "Example Coffee House",
    sampleContact: "hello@coffee.example.com",
    sampleScore: 81,
    missing: "No website at all",
    offer: "Their first website",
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
  /** The visitor's own position, once they share it: the globe turns there. */
  here?: [number, number] | null;
}

export function InteractiveGlobe3D({
  selectedCityId,
  onSelectCity,
  here = null,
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
    targetFocusRef.current = locationToAngles(...(here ?? activeNode.coords));
  }, [activeNode, here]);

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
      dark: 1,
      diffuse: 2.2,
      mapSamples: 16000,
      mapBrightness: 5,
      baseColor: [0.12, 0.62, 0.47],
      markerColor: [1, 0.8, 0.36],
      glowColor: [0.93, 0.95, 0.9],
      arcColor: [1, 0.84, 0.5],
      arcWidth: 0.5,
      arcHeight: 0.28,
      markerElevation: 0.04,
      markers: [
        ...(here ? [{ location: here, size: 0.11 }] : []),
        ...GLOBE_NODES.map((n) => ({
          location: n.coords,
          size: !here && n.id === selectedCityId ? 0.085 : 0.045,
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
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const animate = () => {
      if (pointerInteracting.current === null && !still) {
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
    // Only draw while it is on the screen.
    const visible = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(rafId);
      if (entry.isIntersecting) rafId = requestAnimationFrame(animate);
    });
    visible.observe(canvas);

    return () => {
      visible.disconnect();
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      globe.destroy();
    };
  }, [selectedCityId, here]);

  const contactIcon = activeNode.sampleContact.startsWith("+") ? <Phone className="h-4 w-4 text-emerald-700" /> : <Mail className="h-4 w-4 text-emerald-700" />;

  return (
    <div className="relative mx-auto w-full max-w-[640px] lg:pb-12">
      <div className="relative mx-auto aspect-square w-full max-w-[340px] sm:max-w-[520px] lg:max-w-[min(640px,calc(100vh-190px))]">
        <canvas
          ref={canvasRef}
          role="img"
          aria-label="A globe you can turn"
          onPointerDown={(e) => {
            pointerInteracting.current = e.clientX - pointerInteractionMovement.current;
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
              pointerInteractionMovement.current = (e.clientX - pointerInteracting.current) * 0.008;
            }
          }}
          className={`h-full w-full touch-pan-y select-none ${dragging ? "cursor-grabbing" : "cursor-grab"}`}
          style={{ contain: "layout paint size" }}
        />
        {/* Lifts the black sphere to the brand's deep green */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-[10%] rounded-full mix-blend-screen"
          style={{ background: "radial-gradient(circle at 34% 28%, #14805F 0%, #0A4A37 45%, #06281E 100%)" }}
        />
      </div>

      <div className="relative z-10 mx-auto -mt-20 w-full max-w-[390px] rounded-[20px] bg-white p-4 shadow-[0_30px_70px_-24px_rgba(6,40,30,.5)] ring-1 ring-[#E4E1D8] sm:-mt-28 sm:p-5 lg:absolute lg:bottom-16 lg:left-0 lg:mt-0">
        <p className="text-[13px] text-[#4B4F5C]">Made-up example in {activeNode.city}</p>
        <div className="mt-1 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-[19px] font-extrabold tracking-[-0.02em] text-[#111216]" style={{ fontFamily: "var(--font-display)" }}>
              {activeNode.sampleBiz}
            </p>
            <p className="mt-0.5 flex items-center gap-2 text-[14px] text-[#272A34]">
              {contactIcon}
              {activeNode.sampleContact}
            </p>
          </div>
          <ScoreRing score={activeNode.sampleScore} size={60} />
        </div>
        <p className="mt-3 border-t border-[#E4E1D8] pt-3 text-[14px] leading-snug text-[#272A34]">
          <span className="font-semibold text-rose-700">{activeNode.missing}.</span> You could offer: {activeNode.offer.toLowerCase()}.
        </p>
      </div>

      <div className="relative z-10 mt-4 flex flex-wrap justify-center gap-2 lg:absolute lg:inset-x-0 lg:bottom-0 lg:mt-0 lg:justify-start" role="group" aria-label="Example city">
        {GLOBE_NODES.map((node) => {
          const active = !here && node.id === activeNode.id;
          return (
            <button
              key={node.id}
              type="button"
              aria-pressed={active}
              onClick={() => onSelectCity(node)}
              className={`inline-flex min-h-10 items-center gap-1.5 rounded-full px-3.5 text-[14px] font-semibold transition-colors ${
                active ? "bg-[#06281E] text-white" : "bg-white text-[#272A34] ring-1 ring-[#DAD6CA] hover:ring-[#111216]"
              }`}
            >
              <MapPin className="h-3.5 w-3.5 max-sm:hidden" />
              {node.city}
            </button>
          );
        })}
      </div>
    </div>
  );
}
