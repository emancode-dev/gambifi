"use client";

export function Overlay({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-3" role="dialog" aria-modal="true" aria-label={title}>
      <div className={`pixel-panel max-h-[90vh] w-full overflow-y-auto p-4 ${wide ? "max-w-3xl" : "max-w-md"}`}>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-pixel text-2xl">{title}</h2>
          <button className="pixel-btn min-h-[36px] py-1" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
