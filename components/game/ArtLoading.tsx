"use client";

/** Shown for the moment while the world's sprite sheets load. */
export function ArtLoading({ label }: { label: string }) {
  return (
    <div className="fixed inset-0 flex flex-col items-center justify-center gap-4 bg-[#1a1620] text-white" role="status" aria-live="polite">
      <p className="font-pixel text-2xl">{label}</p>
      <div className="h-4 w-48 overflow-hidden border-4 border-white">
        <div className="h-full w-1/2 animate-pulse bg-[#fcc838]" />
      </div>
      <p className="font-pixel text-sm text-white/70">Loading the world...</p>
    </div>
  );
}
