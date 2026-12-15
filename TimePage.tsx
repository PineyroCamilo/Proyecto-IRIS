import { Archive, Clock3, Gauge, Plus, Trophy } from "lucide-react";
import { type FormEvent, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { EmptyState, ErrorState, LoadingState, Modal, PageHeader } from "../components/Ui";
import { apiSend } from "../lib/api";
import { formatDate, formatMoney, parseMoneyToMinor } from "../lib/format";
import { useApiData } from "../lib/hooks";
import type { AppOutletContext } from "../lib/session";
import type {
  Brand,
  PagedResult,
  Product,
  ProfitabilityRow,
  TimeActivity,
  TimeEntry,
  TimeSummary,
} from "../lib/types";

const activityLabels: Record<TimeActivity, string> = {
  development: "Desarrollo",
  maintenance: "Mantenimiento",
  administration: "Administración",
  support: "Soporte",
};

function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return `${hours} h${remainder ? ` ${remainder} min` : ""}`;
}

function TimeForm({
  products,
  brands,
  onClose,
  onSaved,
}: {
  products: Product[];
  brands: Brand[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [scope, setScope] = useState<"product" | "brand">("product");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const hours = Number(String(data.get("hours")).replace(",", "."));
    const rateText = String(data.get("hourlyCost") ?? "").trim();
    const hourlyCostMinor = rateText ? parseMoneyToMinor(rateText) : null;
    if (!Number.isFinite(hours) || hours <= 0 || hours > 24) {
      setError("Ingresa entre 0,25 y 24 horas.");
      return;
    }
    if (rateText && hourlyCostMinor === null) {
      setError("El costo horario no es válido.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await apiSend<TimeEntry>("/api/time", "POST", {
        productId: scope === "product" ? String(data.get("productId")) : null,
        brandId: scope === "brand" ? String(data.get("brandId")) : null,
        activity: String(data.get("activity")),
        minutes: Math.round(hours * 60),
        entryDate: String(data.get("entryDate")),
        hourlyCostMinor,
        currency: hourlyCostMinor === null ? null : String(data.get("currency")),
        notes: String(data.get("notes") ?? ""),
      });
      onSaved();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No se pudo registrar el tiempo.");
    } finally {
      setSaving(false);
    }
  }
  return (
    <Modal
      title="Registrar tiempo real"
      description="Las horas se vinculan a un producto o a una marca y conservan su costo original por moneda."
      onClose={onClose}
    >
      <form className="form-grid" onSubmit={submit}>
        <label>
          <span>Ámbito</span>
          <select
            value={scope}
            onChange={(event) => setScope(event.target.value as "product" | "brand")}
          >
            <option value="product">Producto</option>
            <option value="brand">Marca</option>
          </select>
        </label>
        {scope === "product" ? (
          <label>
            <span>Producto</span>
            <select name="productId" required>
              {products.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.code} · {item.name}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <label>
            <span>Marca</span>
            <select name="brandId" required>
              {brands.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          <span>Actividad</span>
          <select name="activity">
            {Object.entries(activityLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Horas reales</span>
          <input
            inputMode="decimal"
            min="0.25"
            max="24"
            name="hours"
            placeholder="1,5"
            required
            step="0.25"
            type="number"
          />
        </label>
        <label>
          <span>Fecha</span>
          <input
            defaultValue={new Date().toISOString().slice(0, 10)}
            name="entryDate"
            required
            type="date"
          />
        </label>
        <label>
          <span>Moneda del costo</span>
          <select name="currency">
            <option value="USD">USD</option>
            <option value="UYU">UYU</option>
          </select>
        </label>
        <label className="field-span-2">
          <span>Costo horario (opcional)</span>
          <input inputMode="decimal" name="hourlyCost" placeholder="25.00" />
        </label>
        <label className="field-span-2">
          <span>Notas</span>
          <textarea name="notes" rows={3} />
        </label>
        {error && (
          <p className="form-error field-span-2" role="alert">
            {error}
          </p>
        )}
        <div className="form-actions field-span-2">
          <button className="button button--ghost" onClick={onClose} type="button">
            Cancelar
          </button>
          <button className="button button--primary" disabled={saving} type="submit">
            {saving ? "Registrando…" : "Registrar tiempo"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function RankingTable({ rankings }: { rankings: ProfitabilityRow[] }) {
  if (rankings.length === 0)
    return (
      <EmptyState
        title="Sin clasificación disponible"
        description="La rentabilidad aparecerá cuando existan ingresos, gastos u horas asociados."
      />
    );
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Producto</th>
            <th>Resultado</th>
            <th>Horas</th>
            <th>Beneficio / hora</th>
            <th>Crecimiento</th>
            <th>Autonomía</th>
          </tr>
        </thead>
        <tbody>
          {rankings.map((row, index) => (
            <tr key={`${row.productId}-${row.currency ?? "none"}`}>
              <td>
                <span className="rank-number">{index + 1}</span>
                <strong>
                  {row.code} · {row.name}
                </strong>
                <span className="cell-subtitle">{row.brandName}</span>
              </td>
              <td>
                {row.operatingResultMinor === null || row.currency === null
                  ? "—"
                  : formatMoney(row.operatingResultMinor, row.currency)}
              </td>
              <td>{formatDuration(row.minutes)}</td>
              <td>
                {row.profitPerHourMinor === null || row.currency === null
                  ? "—"
                  : formatMoney(row.profitPerHourMinor, row.currency)}
              </td>
              <td>
                {row.growthPercent === null
                  ? "—"
                  : `${row.growthPercent > 0 ? "+" : ""}${row.growthPercent.toFixed(1)}%`}
              </td>
              <td>{row.autonomyScore === null ? "—" : `${row.autonomyScore}/100`}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function TimePage() {
  const { canWrite } = useOutletContext<AppOutletContext>();
  const [activity, setActivity] = useState("");
  const [product, setProduct] = useState("");
  const [offset, setOffset] = useState(0);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const params = new URLSearchParams({ limit: "50", offset: String(offset) });
  if (activity) params.set("activity", activity);
  if (product) params.set("product", product);
  const entries = useApiData<PagedResult<TimeEntry>>(`/api/time?${params}`);
  const summary = useApiData<TimeSummary>(
    `/api/time-summary${product ? `?product=${encodeURIComponent(product)}` : ""}`,
  );
  const rankings = useApiData<ProfitabilityRow[]>("/api/rankings");
  const products = useApiData<Product[]>("/api/products");
  const brands = useApiData<Brand[]>("/api/brands");
  async function archive(entry: TimeEntry) {
    if (!window.confirm("¿Archivar este registro de tiempo?")) return;
    try {
      await apiSend<{ ok: true }>(`/api/time/${entry.id}`, "DELETE");
      entries.reload();
      summary.reload();
      rankings.reload();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No se pudo archivar el registro.");
    }
  }
  const reloadAll = () => {
    entries.reload();
    summary.reload();
    rankings.reload();
  };

  return (
    <div className="page">
      <PageHeader
        eyebrow="Time & profitability"
        title="Tiempo y rentabilidad"
        description="Horas reales, costo operativo y retorno por producto, sin mezclar monedas ni imputaciones desconocidas."
        actions={
          canWrite && (
            <button
              className="button button--primary"
              onClick={() => setShowForm(true)}
              type="button"
            >
              <Plus aria-hidden="true" /> Registrar tiempo
            </button>
          )
        }
      />
      <section className="panel list-toolbar">
        <select
          aria-label="Filtrar por producto"
          value={product}
          onChange={(event) => {
            setProduct(event.target.value);
            setOffset(0);
          }}
        >
          <option value="">Todos los productos</option>
          {products.data?.map((item) => (
            <option key={item.id} value={item.id}>
              {item.code} · {item.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Filtrar por actividad"
          value={activity}
          onChange={(event) => {
            setActivity(event.target.value);
            setOffset(0);
          }}
        >
          <option value="">Todas las actividades</option>
          {Object.entries(activityLabels).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </section>
      {error && (
        <div className="inline-alert" role="alert">
          {error}
        </div>
      )}
      {summary.data && (
        <section className="metric-grid metric-grid--three">
          <article className="metric-card">
            <Clock3 aria-hidden="true" />
            <span>Horas acumuladas</span>
            <strong>{formatDuration(summary.data.totalMinutes)}</strong>
            <small>Tiempo real registrado</small>
          </article>
          <article className="metric-card">
            <Gauge aria-hidden="true" />
            <span>Mantenimiento mensual</span>
            <strong>{formatDuration(summary.data.maintenanceMinutesCurrentMonth)}</strong>
            <small>Mes calendario actual</small>
          </article>
          <article className="metric-card">
            <BadgeCosts costs={summary.data.imputedCosts} />
          </article>
        </section>
      )}
      <section className="panel ranking-panel">
        <div className="panel__header">
          <div>
            <p className="eyebrow">Clasificación ejecutiva</p>
            <h2>Beneficio, crecimiento y autonomía</h2>
          </div>
          <Trophy className="panel__symbol" aria-hidden="true" />
        </div>
        {rankings.loading ? (
          <LoadingState label="Calculando rentabilidad" />
        ) : rankings.error ? (
          <ErrorState message={rankings.error} retry={rankings.reload} />
        ) : (
          <RankingTable rankings={rankings.data ?? []} />
        )}
      </section>
      <section className="panel time-log">
        <div className="panel__header">
          <div>
            <p className="eyebrow">Registro operativo</p>
            <h2>Tiempo invertido</h2>
          </div>
          <Clock3 className="panel__symbol" aria-hidden="true" />
        </div>
        {entries.loading ? (
          <LoadingState />
        ) : entries.error ? (
          <ErrorState message={entries.error} retry={entries.reload} />
        ) : entries.data?.total === 0 ? (
          <EmptyState
            title="Sin horas registradas"
            description="Registra trabajo real de desarrollo, mantenimiento, administración o soporte."
          />
        ) : (
          <>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Ámbito</th>
                    <th>Actividad</th>
                    <th>Duración</th>
                    <th>Costo horario</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {entries.data?.items.map((entry) => (
                    <tr key={entry.id}>
                      <td>{formatDate(entry.entryDate)}</td>
                      <td>
                        <strong>
                          {entry.productCode
                            ? `${entry.productCode} · ${entry.productName}`
                            : entry.brandName}
                        </strong>
                        <span className="cell-subtitle">{entry.notes || "Sin notas"}</span>
                      </td>
                      <td>{activityLabels[entry.activity]}</td>
                      <td>{formatDuration(entry.minutes)}</td>
                      <td>
                        {entry.hourlyCostMinor === null || entry.currency === null
                          ? "—"
                          : formatMoney(entry.hourlyCostMinor, entry.currency)}
                      </td>
                      <td>
                        {canWrite && (
                          <button
                            className="icon-button icon-button--danger"
                            aria-label="Archivar registro"
                            onClick={() => archive(entry)}
                            type="button"
                          >
                            <Archive aria-hidden="true" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="pagination">
              <span>
                {offset + 1}–{Math.min(offset + 50, entries.data?.total ?? 0)} de{" "}
                {entries.data?.total}
              </span>
              <div>
                <button
                  className="button button--ghost"
                  disabled={offset === 0}
                  onClick={() => setOffset(Math.max(0, offset - 50))}
                  type="button"
                >
                  Anterior
                </button>
                <button
                  className="button button--ghost"
                  disabled={offset + 50 >= (entries.data?.total ?? 0)}
                  onClick={() => setOffset(offset + 50)}
                  type="button"
                >
                  Siguiente
                </button>
              </div>
            </div>
          </>
        )}
      </section>
      {showForm && products.data && brands.data && (
        <TimeForm
          products={products.data}
          brands={brands.data}
          onClose={() => setShowForm(false)}
          onSaved={() => {
            setShowForm(false);
            reloadAll();
          }}
        />
      )}
    </div>
  );
}

function BadgeCosts({ costs }: { costs: TimeSummary["imputedCosts"] }) {
  return (
    <>
      <BadgeDollarIcon />
      <span>Costo operativo imputado</span>
      <strong>
        {costs.length === 0
          ? "—"
          : costs.map((item) => formatMoney(item.costMinor, item.currency)).join(" · ")}
      </strong>
      <small>{costs.length === 0 ? "Sin costo horario registrado" : "Separado por moneda"}</small>
    </>
  );
}

function BadgeDollarIcon() {
  return (
    <span className="metric-icon" aria-hidden="true">
      ¤
    </span>
  );
}
