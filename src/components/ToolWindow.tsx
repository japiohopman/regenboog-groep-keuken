import { useEffect, useRef, useState } from "react";
import type { PointerEvent, ReactNode } from "react";

type Position = { x: number; y: number };

function clampPosition(position: Position, width: number, height: number): Position {
  const maxX = Math.max(8, window.innerWidth - width - 8);
  const maxY = Math.max(8, window.innerHeight - Math.min(height, window.innerHeight - 16) - 8);
  return {
    x: Math.min(Math.max(8, position.x), maxX),
    y: Math.min(Math.max(8, position.y), maxY),
  };
}

function readPosition(id: string): Position | null {
  try {
    const raw = localStorage.getItem(`keukenplanner-tool-position-${id}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Position;
    if (typeof parsed.x === "number" && typeof parsed.y === "number") return parsed;
  } catch {
    // Een ongeldige opgeslagen positie wordt genegeerd.
  }
  return null;
}

export default function ToolWindow({
  id, title, active, onFocus, onClose, onMinimize, onBackToCatalog, children,
}: {
  id: string;
  title: string;
  active: boolean;
  onFocus: () => void;
  onClose: () => void;
  onMinimize: () => void;
  onBackToCatalog?: () => void;
  children: ReactNode;
}) {
  const elementRef = useRef<HTMLElement | null>(null);
  const dragRef = useRef<{ pointerId: number; offsetX: number; offsetY: number } | null>(null);
  const [position, setPosition] = useState<Position>(() => {
    const estimatedWidth = id === "kitchen-tools-workspace"
      ? (window.innerWidth <= 900 ? 680 : 780)
      : id === "portions"
        ? (window.innerWidth <= 900 ? 700 : 820)
        : 420;
    const saved = readPosition(id);
    if (saved) return clampPosition(saved, estimatedWidth, 560);
    return clampPosition({
      x: window.innerWidth - estimatedWidth - 24,
      y: 112,
    }, estimatedWidth, 560);
  });

  useEffect(() => {
    try {
      localStorage.setItem(`keukenplanner-tool-position-${id}`, JSON.stringify(position));
    } catch {
      // De widget blijft bruikbaar als lokale opslag niet beschikbaar is.
    }
  }, [id, position]);

  useEffect(() => {
    function keepInView() {
      const rect = elementRef.current?.getBoundingClientRect();
      if (!rect) return;
      setPosition((current) => clampPosition(current, rect.width, rect.height));
    }
    window.addEventListener("resize", keepInView);
    return () => window.removeEventListener("resize", keepInView);
  }, []);

  function startDrag(event: PointerEvent<HTMLDivElement>) {
    if ((event.target as HTMLElement).closest("button")) return;
    const rect = elementRef.current?.getBoundingClientRect();
    if (!rect) return;
    event.preventDefault();
    onFocus();
    dragRef.current = {
      pointerId: event.pointerId,
      offsetX: event.clientX - rect.left,
      offsetY: event.clientY - rect.top,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function moveDrag(event: PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    const rect = elementRef.current?.getBoundingClientRect();
    if (!drag || drag.pointerId !== event.pointerId || !rect) return;
    setPosition(clampPosition({
      x: event.clientX - drag.offsetX,
      y: event.clientY - drag.offsetY,
    }, rect.width, rect.height));
  }

  function stopDrag(event: PointerEvent<HTMLDivElement>) {
    if (dragRef.current?.pointerId === event.pointerId) dragRef.current = null;
  }

  return (
    <section ref={elementRef} className={active ? "tool-window active" : "tool-window"}
      data-tool-id={id} role="dialog" aria-label={title} aria-modal={false}
      onPointerDown={onFocus} style={{ left: position.x, top: position.y, zIndex: active ? 2100 : 2050 }}>
      <div className="tool-window-titlebar" onPointerDown={startDrag} onPointerMove={moveDrag}
        onPointerUp={stopDrag} onPointerCancel={stopDrag}>
        {onBackToCatalog ? (
          <button type="button" className="tool-window-back" onClick={onBackToCatalog} aria-label="Terug naar alle Tools">
            <span aria-hidden="true">←</span><span>Tools</span>
          </button>
        ) : null}
        <strong><span aria-hidden="true">⠿</span>{title}</strong>
        <div className="tool-window-actions">
          <button type="button" aria-label={`${title} minimaliseren`} title="Minimaliseren" onClick={onMinimize}>−</button>
          <button type="button" aria-label={`${title} sluiten`} title="Sluiten" onClick={onClose}>×</button>
        </div>
      </div>
      <div className="tool-window-body">{children}</div>
    </section>
  );
}
