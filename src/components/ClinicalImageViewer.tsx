"use client";

import { useEffect, useState } from "react";
import { TransformComponent, TransformWrapper } from "react-zoom-pan-pinch";
import {
  ChevronLeft,
  ChevronRight,
  Contrast,
  ExternalLink,
  RotateCcw,
  RotateCw,
  Sun,
  X,
  ZoomIn,
  ZoomOut,
  RefreshCw,
} from "lucide-react";

export interface ViewerImage {
  id: string;
  url: string;
  fileName: string;
}

interface ClinicalImageViewerProps {
  images: ViewerImage[];
  initialIndex: number;
  onClose: () => void;
}

export function ClinicalImageViewer({
  images,
  initialIndex,
  onClose,
}: ClinicalImageViewerProps) {
  const [index, setIndex] = useState(initialIndex);
  const [rotation, setRotation] = useState(0);
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [inverted, setInverted] = useState(false);

  const current = images[index];

  function resetFilters() {
    setRotation(0);
    setBrightness(100);
    setContrast(100);
    setInverted(false);
  }

  function goPrev() {
    setIndex((prev) => (prev > 0 ? prev - 1 : images.length - 1));
    resetFilters();
  }

  function goNext() {
    setIndex((prev) => (prev < images.length - 1 ? prev + 1 : 0));
    resetFilters();
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft" && images.length > 1) goPrev();
      if (e.key === "ArrowRight" && images.length > 1) goNext();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [images.length]);

  if (!current) return null;

  const filterStyle = `brightness(${brightness}%) contrast(${contrast}%) ${
    inverted ? "invert(100%)" : ""
  }`;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/95 text-white flex flex-col select-none"
      onClick={onClose}
    >
      <TransformWrapper
        key={current.id}
        initialScale={1}
        minScale={0.5}
        maxScale={8}
        centerOnInit
      >
        {({ zoomIn, zoomOut, resetTransform }) => (
          <>
            {/* Top Toolbar */}
            <div
              className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-slate-950/90 border-b border-white/10"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-xs font-semibold px-2 py-0.5 rounded bg-white/10 text-sky-300">
                  {index + 1} / {images.length}
                </span>
                <span className="text-xs sm:text-sm font-medium truncate max-w-[200px] sm:max-w-md">
                  {current.fileName}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => zoomIn()}
                  className="p-2 rounded-lg bg-white/10 hover:bg-white/20 transition cursor-pointer"
                  title="Zoom In"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => zoomOut()}
                  className="p-2 rounded-lg bg-white/10 hover:bg-white/20 transition cursor-pointer"
                  title="Zoom Out"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setRotation((r) => (r - 90 + 360) % 360)}
                  className="p-2 rounded-lg bg-white/10 hover:bg-white/20 transition cursor-pointer"
                  title="Rotate Left 90°"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setRotation((r) => (r + 90) % 360)}
                  className="p-2 rounded-lg bg-white/10 hover:bg-white/20 transition cursor-pointer"
                  title="Rotate Right 90°"
                >
                  <RotateCw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setInverted((v) => !v)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    inverted
                      ? "bg-sky-500 text-white"
                      : "bg-white/10 hover:bg-white/20 text-slate-200"
                  }`}
                  title="Invert X-Ray Colors"
                >
                  Invert
                </button>
                <button
                  type="button"
                  onClick={() => {
                    resetTransform();
                    resetFilters();
                  }}
                  className="p-2 rounded-lg bg-white/10 hover:bg-white/20 transition cursor-pointer"
                  title="Reset View & Filters"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
                <a
                  href={current.url}
                  target="_blank"
                  rel="noreferrer"
                  className="p-2 rounded-lg bg-white/10 hover:bg-white/20 transition"
                  title="Open Original"
                >
                  <ExternalLink className="w-4 h-4" />
                </a>
                <button
                  type="button"
                  onClick={onClose}
                  className="p-2 rounded-lg bg-red-500/20 hover:bg-red-500/40 text-red-200 transition cursor-pointer ml-1"
                  title="Close (Esc)"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Main Viewport */}
            <div
              className="relative flex-1 flex items-center justify-center overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {images.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={goPrev}
                    className="absolute left-3 z-20 p-2.5 rounded-full bg-black/60 hover:bg-black/90 border border-white/15 text-white cursor-pointer"
                    title="Previous image"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={goNext}
                    className="absolute right-3 z-20 p-2.5 rounded-full bg-black/60 hover:bg-black/90 border border-white/15 text-white cursor-pointer"
                    title="Next image"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}

              <TransformComponent
                wrapperStyle={{ width: "100%", height: "100%" }}
                contentStyle={{
                  width: "100%",
                  height: "100%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={current.url}
                  alt={current.fileName}
                  style={{
                    transform: `rotate(${rotation}deg)`,
                    filter: filterStyle,
                  }}
                  className="max-h-[78vh] max-w-[90vw] object-contain transition-transform duration-150"
                />
              </TransformComponent>
            </div>

            {/* Bottom Brightness & Contrast Controls */}
            <div
              className="flex flex-wrap items-center justify-center gap-6 px-4 py-3 bg-slate-950/90 border-t border-white/10 text-xs"
              onClick={(e) => e.stopPropagation()}
            >
              <label className="flex items-center gap-2 text-slate-300">
                <Sun className="w-4 h-4 text-amber-300" />
                <span>Brightness</span>
                <input
                  type="range"
                  min={40}
                  max={200}
                  value={brightness}
                  onChange={(e) => setBrightness(Number(e.target.value))}
                  className="w-28 accent-sky-400"
                />
                <span className="w-9 text-right font-mono">{brightness}%</span>
              </label>

              <label className="flex items-center gap-2 text-slate-300">
                <Contrast className="w-4 h-4 text-sky-300" />
                <span>Contrast</span>
                <input
                  type="range"
                  min={40}
                  max={250}
                  value={contrast}
                  onChange={(e) => setContrast(Number(e.target.value))}
                  className="w-28 accent-sky-400"
                />
                <span className="w-9 text-right font-mono">{contrast}%</span>
              </label>

              <span className="hidden md:inline text-slate-500">
                Scroll or pinch to zoom • Drag to pan
              </span>
            </div>
          </>
        )}
      </TransformWrapper>
    </div>
  );
}
