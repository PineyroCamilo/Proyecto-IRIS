import { Activity, CalendarRange, Database, Globe2, Link2, Plus, RefreshCw } from "lucide-react";
import { type FormEvent, useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { TrendChart } from "../components/TrendChart";
import { EmptyState, ErrorState, LoadingState, Modal, PageHeader } from "../components/Ui";
import { apiSend } from "../lib/api";
import { dateRangeForPreset, formatDateTime } from "../lib/format";
import { useApiData } from "../lib/hooks";
import type { AppOutletContext } from "../lib/session";
import type { AnalyticsCenterData, Brand, Integration, Product, SourceMapping } from "../lib/types";

function MetricCard({
  label,
  value,
  note,
}: {
  label: string;
  value: number | null;
  note?: string | undefined;
}) {
  return (
    <article className="metric-card">
      <span>{label}</span>
      <strong>{value === null ? "—" : value.toLocaleString("es-UY")}</strong>
      <small>{value === null ? "Dato no comparable o aún no disponible" : note}</small>
    </article>
  );
}

function MappingForm({
  products,
  integrations,
  onClose,
  onSaved,
}: {
  products: Product[];
  integrations: Integration[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const property = String(data.get("property")).trim();
    setSaving(true);
    setError(null);
    try {
      await apiSend<SourceMapping>("/api/mappings", "POST", {
        productId: String(data.get("productId")),
        integrationId: String(data.get("integrationId")),
        sourceType: "analytics",
        scopeKey: property,
        externalScope: property,
        streamId: String(data.get("streamId") ?? "").trim() || null,
        metricFamily: "ga4-core",
        allocationRule: "direct",
        config: {},
      });
      onSaved();
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "No se pudo registrar el ámbito de medición.",
      );
    } finally {
      setSaving(false);
    }
  }
  return (
    <Modal
      title="Asociar propiedad de Analytics"
      description="El vínculo quedará pendiente hasta completar una consulta autenticada."
      onClose={onClose}
    >
      <form className="form-grid" onSubmit={submit}>
        <label>
          <span>Producto</span>
          <select name="productId" required>
            {products.map((product) => (
              <option key={product.id} value={product.id}>
                {product.code} · {product.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Proveedor</span>
          <select name="integrationId" required>
            {integrations
              .filter((item) => item.provider === "ga4")
              .map((item) => (
                <option key={item.id} value={item.id}>
                  {item.displayName}
                </option>
              ))}
          </select>
        </label>
        <label className="field-span-2">
          <span>Propiedad verificable</span>
          <input
            name="property"
            pattern="properties/[0-9]+"
            placeholder="properties/123456789"
            required
          />
        </label>
        <label className="field-span-2">
          <span>ID de flujo (opcional)</span>
          <input name="streamId" placeholder="1234567890" />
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
            {saving ? "Guardando…" : "Guardar asociación"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function AnalyticsPage() {
  const { canWrite } = useOutletContext<AppOutletContext>();
  const initial = useMemo(() => dateRangeForPreset("30d"), []);
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to);
  const [brand, setBrand] = useState("");
  const [product, setProduct] = useState("");
  const [showMapping, setShowMapping] = useState(false);
  const query = new URLSearchParams({ from, to });
  if (brand) query.set("brand", brand);
  if (product) query.set("product", product);
  const analytics = useApiData<AnalyticsCenterData>(`/api/analytics?${query}`);
  const brands = useApiData<Brand[]>("/api/brands");
  const products = useApiData<Product[]>("/api/products");
  const integrations = useApiData<Integration[]>("/api/integrations");
  const mappings = useApiData<SourceMapping[]>("/api/mappings?sourceType=analytics");
  const visibleProducts = (products.data ?? []).filter((item) => !brand || item.brandId === brand);
  const data = analytics.data;

  return (
    <div className="page">
      <PageHeader
        eyebrow="Product intelligence"
        title="Analytics Center"
        description="Métricas históricas diarias con procedencia, comparabilidad y estado de actualización explícitos."
        actions={
          canWrite && (
            <button
              className="button button--primary"
              onClick={() => setShowMapping(true)}
              type="button"
            >
              <Plus aria-hidden="true" /> Asociar fuente
            </button>
          )
        }
      />
      <section className="panel compact-filters analytics-filters">
        <CalendarRange aria-hidden="true" />
        <label>
          <span>Desde</span>
          <input type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
        </label>
        <label>
          <span>Hasta</span>
          <input type="date" value={to} onChange={(event) => setTo(event.target.value)} />
        </label>
        <label>
          <span>Marca</span>
          <select
            value={brand}
            onChange={(event) => {
              setBrand(event.target.value);
              setProduct("");
            }}
          >
            <option value="">Todo IRIS</option>
            {brands.data?.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Producto</span>
          <select value={product} onChange={(event) => setProduct(event.target.value)}>
            <option value="">Todos</option>
            {visibleProducts.map((item) => (
              <option key={item.id} value={item.id}>
                {item.code} · {item.name}
              </option>
            ))}
          </select>
        </label>
      </section>
      {analytics.loading && <LoadingState label="Consolidando métricas diarias" />}
      {analytics.error && <ErrorState message={analytics.error} retry={analytics.reload} />}
      {data && (
        <>
          <section className="metric-grid">
            <MetricCard label="Usuarios activos" value={data.totals.activeUsers} />
            <MetricCard
              label="Usuarios únicos"
              value={data.totals.totalUsers}
              note={data.totals.uniqueMetricsComparable ? "Ámbito comparable" : undefined}
            />
            <MetricCard
              label="Sesiones"
              value={data.totals.sessions}
              note={
                data.comparisons.sessions.changePercent === null
                  ? undefined
                  : `${data.comparisons.sessions.changePercent > 0 ? "+" : ""}${data.comparisons.sessions.changePercent.toFixed(1)}% vs. período anterior`
              }
            />
            <MetricCard
              label="Páginas vistas"
              value={data.totals.pageViews}
              note={
                data.comparisons.pageViews.changePercent === null
                  ? undefined
                  : `${data.comparisons.pageViews.changePercent > 0 ? "+" : ""}${data.comparisons.pageViews.changePercent.toFixed(1)}% vs. período anterior`
              }
            />
          </section>
          <section className="analytics-layout">
            <article className="panel chart-panel">
              <div className="panel__header">
                <div>
                  <p className="eyebrow">Evolución histórica</p>
                  <h2>Actividad diaria</h2>
                </div>
                <Activity className="panel__symbol" aria-hidden="true" />
              </div>
              <TrendChart points={data.points} />
              <div className="data-foot">
                <span>
                  <Database aria-hidden="true" /> {data.sourceCount} fuente
                  {data.sourceCount === 1 ? "" : "s"}
                </span>
                <span>
                  <RefreshCw aria-hidden="true" /> {formatDateTime(data.lastUpdatedAt)}
                </span>
                <span className={`coverage coverage--${data.coverage}`}>
                  {data.coverage === "empty"
                    ? "Sin cobertura"
                    : data.coverage === "partial"
                      ? "Cobertura parcial"
                      : "Cobertura completa"}
                </span>
              </div>
            </article>
            <article className="panel">
              <div className="panel__header">
                <div>
                  <p className="eyebrow">Procedencia</p>
                  <h2>Países</h2>
                </div>
                <Globe2 className="panel__symbol" aria-hidden="true" />
              </div>
              {data.countries.length === 0 ? (
                <EmptyState
                  title="Sin procedencia disponible"
                  description="IRIS no sustituye un dato desconocido por cero."
                />
              ) : (
                <div className="country-list">
                  {data.countries.slice(0, 12).map((country) => (
                    <div key={country.countryCode}>
                      <span>{country.countryName}</span>
                      <strong>
                        {country.sessions === null
                          ? "—"
                          : `${country.sessions.toLocaleString("es-UY")} sesiones`}
                      </strong>
                    </div>
                  ))}
                </div>
              )}
            </article>
          </section>
        </>
      )}
      <section className="panel source-panel">
        <div className="panel__header">
          <div>
            <p className="eyebrow">Trazabilidad</p>
            <h2>Ámbitos de medición</h2>
          </div>
          <Link2 className="panel__symbol" aria-hidden="true" />
        </div>
        {mappings.data?.length === 0 ? (
          <EmptyState
            title="Sin asociaciones configuradas"
            description="Asocia cada código de producto a una propiedad verificable."
          />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Producto</th>
                  <th>Proveedor</th>
                  <th>Ámbito</th>
                  <th>Flujo</th>
                  <th>Verificación</th>
                </tr>
              </thead>
              <tbody>
                {mappings.data?.map((mapping) => (
                  <tr key={mapping.id}>
                    <td>
                      {mapping.productCode
                        ? `${mapping.productCode} · ${mapping.productName}`
                        : "Sin atribuir"}
                    </td>
                    <td>{mapping.displayName}</td>
                    <td className="mono">{mapping.externalScope}</td>
                    <td>{mapping.streamId ?? "Todo el ámbito"}</td>
                    <td>
                      <span
                        className={`connection-status connection-status--${mapping.verifiedAt ? "connected" : "disconnected"}`}
                      >
                        {mapping.verifiedAt
                          ? `Verificada ${formatDateTime(mapping.verifiedAt)}`
                          : "Pendiente"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {showMapping && products.data && integrations.data && (
        <MappingForm
          products={products.data}
          integrations={integrations.data}
          onClose={() => setShowMapping(false)}
          onSaved={() => {
            setShowMapping(false);
            mappings.reload();
            analytics.reload();
          }}
        />
      )}
    </div>
  );
}
