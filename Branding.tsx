import { CarFront, Compass, PanelsTopLeft } from "lucide-react";

export function IrisMark({ size = 38 }: { size?: number }) {
  const petals = Array.from({ length: 8 }, (_, index) => index * 45);
  return (
    <svg aria-hidden="true" className="iris-mark" height={size} viewBox="0 0 64 64" width={size}>
      <g fill="currentColor">
        {petals.map((rotation) => (
          <ellipse
            cx="32"
            cy="13"
            key={rotation}
            rx="7"
            ry="13"
            transform={`rotate(${rotation} 32 32)`}
          />
        ))}
        <circle cx="32" cy="32" fill="#18231c" r="9" />
      </g>
    </svg>
  );
}

export function IrisWordmark({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`wordmark${compact ? " wordmark--compact" : ""}`}>
      <IrisMark size={compact ? 30 : 42} />
      <div>
        <strong>IRIS</strong>
        {!compact && <span>Independent Product Company</span>}
      </div>
    </div>
  );
}

export function BrandGlyph({ slug }: { slug: string }) {
  if (slug === "buen-norte") return <Compass aria-hidden="true" />;
  if (slug === "pineyro-autos") return <CarFront aria-hidden="true" />;
  return <PanelsTopLeft aria-hidden="true" />;
}
