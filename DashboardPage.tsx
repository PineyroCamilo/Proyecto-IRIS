import {
  Activity,
  ArrowUpRight,
  BadgeDollarSign,
  Boxes,
  Cable,
  CalendarDays,
  ChartNoAxesCombined,
  CircleDot,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { BrandGlyph } from "../components/Branding";
import { EmptyState, ErrorState, LifecycleBadge, LoadingState, PageHeader } from "../components/Ui";
import { dateRangeForPreset, formatMoney } from "../lib/format";
import { useApiData } from "../lib/hooks";
import type { DashboardData } from "../lib/types";

export function DashboardPage() {
  const [preset, setPreset] = useState("30d");
  const [brand, setBrand] = useState("");
  const [product, setProduct] = useState("");
  const range = useMemo(() => dateRangeForPreset(preset), [preset]);
  const query = new URLSearchParams({ from: range.from, to: range.to });
  if (brand) query.set("brand", brand);
  if (product) query.set("product", product);
  const dashboard = useApiData<DashboardData>(`/api/dashboard?${query.toString()}`);

  const financialHeadline = (() => {
    const finance = dashboard.data?.finance ?? [];
    if (finance.length === 0) return "Sin registros";
    if (finance.length > 1) return `${finance.length} monedas`;
    const item = finance[0];
    return item ? formatMoney(item.operatingResultMinor, item.currency) : "Sin registros";
  })();

  return (
    <div className="page page--dashboard">
      <PageHeader
        actions={
          <div className="filter-bar filter-bar--header">
            <CalendarDays aria-hidden="true" />
            <select
              aria-label="Período"
              onChange={(event) => setPreset(event.target.value)}
              value={preset}
            >
              <option value="today">Hoy</option>
              <option value="7d">Últimos 7 días</option>
              <option value="30d">Últimos 30 días</option>
              <option value="month">Este mes</option>
              <option value="year">Este año</option>
            </select>
          </div>
        }
        description="Una vista operativa del portafolio, con cobertura explícita y sin métricas inventadas."
        eyebrow="Casa central · Ecosystem operations"
        title="Control Center"
      />

      {dashboard.loading && <LoadingState label="Consultando el estado del ecosistema" />}
      {dashboard.error && <ErrorState message={dashboard.error} retry={dashboard.reload} />}
      {dashboard.data && (
        <>
          <section aria-label="Filtros de tablero" className="panel compact-filters">
            <label>
              <span>Marca</span>
              <select
                onChange={(event) => {
                  setBrand(event.target.value);
                  setProduct("");
                }}
                value={brand}
              >
                <option value="">Todas las marcas</option>
                {dashboard.data.brands.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Producto</span>
              <select onChange={(event) => setProduct(event.target.value)} value={product}>
                <option value="">Todos los productos</option>
                {dashboard.data.products.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.code} · {item.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="coverage-pill">
              <CircleDot aria-hidden="true" />
              Finanzas:{" "}
              {dashboard.data.coverage.finance === "empty" ? "sin registros" : "cobertura parcial"}
            </div>
          </section>

          <section aria-label="Marcas" className="brand-grid">
            {dashboard.data.brands.map((item) => (
              <article className={`brand-card brand-card--${item.slug}`} key={item.id}>
                <div className="brand-card__icon">
                  <BrandGlyph slug={item.slug} />
                </div>
                <div className="brand-card__identity">
                  <span>
                    {item.slug === "open-patio"
                      ? "Digital tools"
                      : item.slug === "buen-norte"
                        ? "Lifestyle & productivity"
                        : "Automotive"}
                  </span>
                  <h2>{item.name}</h2>
                  <p>{item.description}</p>
                </div>
                <div className="brand-card__stats">
                  <strong>{item.productCount ?? 0}</strong>
                  <span>productos inventariados</span>
                  <small>{item.activeProductCount ?? 0} publicados</small>
                </div>
              </article>
            ))}
          </section>

          <section aria-label="Indicadores operativos" className="kpi-grid">
            <article className="kpi-card">
              <div className="kpi-card__icon">
                <Boxes aria-hidden="true" />
              </div>
              <span>Productos visibles</span>
              <strong>{dashboard.data.counts.products}</strong>
              <small>Inventario persistido</small>
            </article>
            <article className="kpi-card">
              <div className="kpi-card__icon">
                <Activity aria-hidden="true" />
              </div>
              <span>Publicados</span>
              <strong>{dashboard.data.counts.publishedProducts}</strong>
              <small>Estado de ciclo, no salud técnica</small>
            </article>
            <article className="kpi-card">
              <div className="kpi-card__icon">
                <BadgeDollarSign aria-hidden="true" />
              </div>
              <span>Resultado operativo</span>
              <strong className="kpi-card__value--small">{financialHeadline}</strong>
              <small>Ingresos reconocidos menos gastos</small>
            </article>
            <article className="kpi-card">
              <div className="kpi-card__icon">
                <Cable aria-hidden="true" />
              </div>
              <span>Integraciones</span>
              <strong>
                {dashboard.data.counts.connectedIntegrations}/
                {dashboard.data.counts.totalIntegrations}
              </strong>
              <small>Conexiones verificadas</small>
            </article>
          </section>

          <section className="dashboard-grid">
            <article className="panel panel--portfolio">
              <div className="panel__header">
                <div>
                  <p className="eyebrow">Portfolio</p>
                  <h2>Productos</h2>
                  <p>Código permanente y estado de ciclo por separado.</p>
                </div>
                <Link className="text-link" to="/products">
                  Ver todos <ArrowUpRight aria-hidden="true" />
                </Link>
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Código</th>
                      <th>Producto</th>
                      <th>Marca</th>
                      <th>Estado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dashboard.data.products.slice(0, 9).map((item) => (
                      <tr key={item.id}>
                        <td>
                          <Link className="code-link" to={`/products/${item.id}`}>
                            {item.code}
                          </Link>
                        </td>
                        <td>
                          <strong>{item.name}</strong>
                          <span className="cell-subtitle">{item.platform}</span>
                        </td>
                        <td>{item.brandName}</td>
                        <td>
                          <LifecycleBadge value={item.lifecycle} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </article>

            <div className="dashboard-stack">
              <article className="panel">
                <div className="panel__header">
                  <div>
                    <p className="eyebrow">Finanzas</p>
                    <h2>Por moneda</h2>
                  </div>
                  <ChartNoAxesCombined aria-hidden="true" className="panel__symbol" />
                </div>
                {dashboard.data.finance.length === 0 ? (
                  <EmptyState
                    description="Cuando registres ingresos o gastos manuales aparecerán aquí, sin convertir monedas automáticamente."
                    title="Aún no hay movimientos en el período"
                  />
                ) : (
                  <div className="finance-summary-list">
                    {dashboard.data.finance.map((item) => (
                      <div className="finance-summary" key={item.currency}>
                        <div>
                          <span>{item.currency}</span>
                          <strong>{formatMoney(item.operatingResultMinor, item.currency)}</strong>
                        </div>
                        <dl>
                          <div>
                            <dt>Ingresos reconocidos</dt>
                            <dd>{formatMoney(item.revenueRecognizedMinor, item.currency)}</dd>
                          </div>
                          <div>
                            <dt>Gastos reconocidos</dt>
                            <dd>{formatMoney(item.expenseRecognizedMinor, item.currency)}</dd>
                          </div>
                        </dl>
                      </div>
                    ))}
                  </div>
                )}
              </article>
              <article className="panel data-status">
                <div className="panel__header">
                  <div>
                    <p className="eyebrow">Cobertura</p>
                    <h2>Analítica sin conectar</h2>
                  </div>
                </div>
                <p>
                  No se muestran visitas, sesiones ni usuarios porque todavía no existe una fuente
                  validada.
                </p>
                <Link className="button button--ghost" to="/integrations">
                  Revisar contratos de integración
                </Link>
              </article>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
