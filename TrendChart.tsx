import { useMemo, useState } from "react";
import type { AnalyticsPoint } from "../lib/types";

type Metric = "sessions" | "pageViews";

const labels: Record<Metric, string> = {
  sessions: "Sesiones",
  pageViews: "Páginas vistas",
};

export function TrendChart({
  points,
  compact = false,
}: {
  points: AnalyticsPoint[];
  compact?: boolean;
}) {
  const [metric, setMetric] = useState<Metric>("sessions");
  const geometry = useMemo(() => {
    const width = 760;
    const height = compact ? 170 : 260;
    const values = points.map((point) => point[metric] ?? 0);
    const maximum = Math.max(...values, 1);
    const coordinates = points.map((point, index) => ({
      x:
        points.length === 1
          ? width / 2
          : 20 + (index / Math.max(points.length - 1, 1)) * (width - 40),
      y: height - 24 - ((point[metric] ?? 0) / maximum) * (height - 52),
      point,
    }));
    return {
      width,
      height,
      coordinates,
      path: coordinates
        .map((item, index) => `${index === 0 ? "M" : "L"}${item.x},${item.y}`)
        .join(" "),
    };
  }, [compact, metric, points]);

  if (points.length === 0) {
    return (
      <div className="chart-empty">No hay una serie histórica disponible para este período.</div>
    );
  }

  return (
    <div className="trend-chart">
      <fieldset className="chart-toggle">
        <legend className="sr-only">Métrica del gráfico</legend>
        {(Object.keys(labels) as Metric[]).map((item) => (
          <button
            className={item === metric ? "is-active" : ""}
            key={item}
            onClick={() => setMetric(item)}
            type="button"
          >
            {labels[item]}
          </button>
        ))}
      </fieldset>
      <svg
        aria-label={`Evolución de ${labels[metric].toLowerCase()}`}
        role="img"
        viewBox={`0 0 ${geometry.width} ${geometry.height}`}
      >
        <defs>
          <linearGradient
            id={`chart-fill-${compact ? "compact" : "full"}`}
            x1="0"
            x2="0"
            y1="0"
            y2="1"
          >
            <stop offset="0" stopColor="#c3cea6" stopOpacity=".24" />
            <stop offset="1" stopColor="#c3cea6" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75].map((line) => (
          <line
            className="chart-gridline"
            key={line}
            x1="20"
            x2="740"
            y1={geometry.height * line}
            y2={geometry.height * line}
          />
        ))}
        <path
          className="chart-area"
          d={`${geometry.path} L${geometry.coordinates.at(-1)?.x},${geometry.height - 20} L${geometry.coordinates[0]?.x},${geometry.height - 20} Z`}
          fill={`url(#chart-fill-${compact ? "compact" : "full"})`}
        />
        <path className="chart-line" d={geometry.path} />
        {geometry.coordinates.map(({ x, y, point }) => (
          <circle className="chart-point" cx={x} cy={y} key={point.date} r="4">
            <title>{`${point.date}: ${point[metric] ?? "dato desconocido"} ${labels[metric].toLowerCase()}`}</title>
          </circle>
        ))}
      </svg>
      <div className="chart-axis">
        <span>{points[0]?.date}</span>
        <span>{points.at(-1)?.date}</span>
      </div>
    </div>
  );
}
