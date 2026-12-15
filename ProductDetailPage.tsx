import {
  Activity,
  ArrowLeft,
  Clock3,
  Download,
  ExternalLink,
  Flag,
  Globe2,
  Link2,
  WalletCards,
} from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { TrendChart } from "../components/TrendChart";
import {
  EmptyState,
  ErrorState,
  LifecycleBadge,
  LoadingState,
  PageHeader,
  PriorityBadge,
  TaskStatusBadge,
} from "../components/Ui";
import { formatDate, formatDateTime, formatMoney } from "../lib/format";
import { useApiData } from "../lib/hooks";
import type { ProductDetail } from "../lib/types";

function duration(minutes: number): string {
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

export function ProductDetailPage() {
  const { id } = useParams();
  const detail = useApiData<ProductDetail>(id ? `/api/products/${encodeURIComponent(id)}` : null);
  if (detail.loading)
    return (
      <div className="page">
        <LoadingState label="Cargando centro de inteligencia" />
      </div>
    );
  if (detail.error || !detail.data)
    return (
      <div className="page">
        <ErrorState message={detail.error ?? "El producto no existe."} retry={detail.reload} />
      </div>
    );
  const { product, finance, tasks, analytics, mappings, time, profitability, availability } =
    detail.data;
  const productProfitability = profitability.find((item) => item.productId === product.id);
  return (
    <div className="page">
      <Link className="back-link" to="/products">
        <ArrowLeft aria-hidden="true" /> Volver a productos
      </Link>
      <PageHeader
        eyebrow={product.code}
        title={product.name}
        description={product.description || `${product.brandName} · ${product.platform}`}
        actions={
          <div className="page-actions">
            <a className="button button--ghost" href={`/api/products/${product.id}/export`}>
              <Download aria-hidden="true" /> Exportar CSV
            </a>
            {product.url && (
              <a
                className="button button--primary"
                href={product.url}
                rel="noreferrer"
                target="_blank"
              >
                Abrir producto <ExternalLink aria-hidden="true" />
              </a>
            )}
          </div>
        }
      />
      <section className="product-hero panel">
        <div className="product-hero__status">
          <LifecycleBadge value={product.lifecycle} />
          <span className="brand-dot" style={{ background: product.brandColor }} />
          {product.brandName}
          <span className={`health health--${availability?.status ?? "unknown"}`}>
            <Activity aria-hidden="true" />
            {availability?.status ?? "sin comprobar"}
          </span>
        </div>
        <dl>
          <div>
            <dt>Código permanente</dt>
            <dd>{product.code}</dd>
          </div>
          <div>
            <dt>Plataforma</dt>
            <dd>{product.platform}</dd>
          </div>
          <div>
            <dt>Responsable</dt>
            <dd>{product.owner || "Sin asignar"}</dd>
          </div>
          <div>
            <dt>Lanzamiento</dt>
            <dd>{formatDate(product.launchDate)}</dd>
          </div>
          <div>
            <dt>Modelo de ingresos</dt>
            <dd>{product.monetization || "Sin definir"}</dd>
          </div>
          <div>
            <dt>Autonomía</dt>
            <dd>
              {product.autonomyScore === null ? "Sin evaluar" : `${product.autonomyScore}/100`}
            </dd>
          </div>
          <div>
            <dt>URL pública</dt>
            <dd>{product.url || "Sin publicar"}</dd>
          </div>
          <div>
            <dt>Última comprobación</dt>
            <dd>{formatDateTime(availability?.checkedAt ?? null)}</dd>
          </div>
        </dl>
        {product.notes && (
          <div className="product-notes">
            <strong>Notas</strong>
            <p>{product.notes}</p>
          </div>
        )}
      </section>
      <section className="metric-grid">
        <article className="metric-card">
          <span>Usuarios activos</span>
          <strong>{analytics.totals.activeUsers?.toLocaleString("es-UY") ?? "—"}</strong>
          <small>
            {analytics.totals.activeUsers === null
              ? "Dato no disponible"
              : "Según la fuente configurada"}
          </small>
        </article>
        <article className="metric-card">
          <span>Usuarios únicos</span>
          <strong>{analytics.totals.totalUsers?.toLocaleString("es-UY") ?? "—"}</strong>
          <small>
            {analytics.totals.uniqueMetricsComparable
              ? "Ámbito comparable"
              : "No sumable entre fuentes o días"}
          </small>
        </article>
        <article className="metric-card">
          <span>Sesiones</span>
          <strong>{analytics.totals.sessions?.toLocaleString("es-UY") ?? "—"}</strong>
          <small>Últimos 30 días</small>
        </article>
        <article className="metric-card">
          <span>Páginas vistas</span>
          <strong>{analytics.totals.pageViews?.toLocaleString("es-UY") ?? "—"}</strong>
          <small>Últimos 30 días</small>
        </article>
      </section>
      <section className="analytics-layout product-intelligence-layout">
        <article className="panel chart-panel">
          <div className="panel__header">
            <div>
              <p className="eyebrow">Evolución histórica</p>
              <h2>Actividad del producto</h2>
            </div>
            <Activity className="panel__symbol" aria-hidden="true" />
          </div>
          <TrendChart points={analytics.points} compact />
          <div className="data-foot">
            <span>
              {analytics.sourceCount} fuente{analytics.sourceCount === 1 ? "" : "s"}
            </span>
            <span>Actualización: {formatDateTime(analytics.lastUpdatedAt)}</span>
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
          {analytics.countries.length === 0 ? (
            <EmptyState
              title="Sin procedencia"
              description="La fuente todavía no aporta países para este producto."
            />
          ) : (
            <div className="country-list">
              {analytics.countries.slice(0, 8).map((country) => (
                <div key={country.countryCode}>
                  <span>{country.countryName}</span>
                  <strong>{country.sessions ?? "—"}</strong>
                </div>
              ))}
            </div>
          )}
        </article>
      </section>
      <section className="detail-grid intelligence-grid">
        <article className="panel">
          <div className="panel__header">
            <div>
              <p className="eyebrow">Finanzas</p>
              <h2>Resumen por moneda</h2>
            </div>
            <WalletCards className="panel__symbol" aria-hidden="true" />
          </div>
          {finance.length === 0 ? (
            <EmptyState
              description="No se reemplazan importes desconocidos por cero."
              title="Sin movimientos asociados"
            />
          ) : (
            <div className="finance-summary-list">
              {finance.map((item) => (
                <div className="finance-summary" key={item.currency}>
                  <div>
                    <span>{item.currency}</span>
                    <strong>{formatMoney(item.operatingResultMinor, item.currency)}</strong>
                  </div>
                  <dl>
                    <div>
                      <dt>Ingresos confirmados/cobrados</dt>
                      <dd>{formatMoney(item.revenueRecognizedMinor, item.currency)}</dd>
                    </div>
                    <div>
                      <dt>Ingresos estimados</dt>
                      <dd>{formatMoney(item.revenueEstimatedMinor, item.currency)}</dd>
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
        <article className="panel">
          <div className="panel__header">
            <div>
              <p className="eyebrow">Tiempo y retorno</p>
              <h2>Operación acumulada</h2>
            </div>
            <Clock3 className="panel__symbol" aria-hidden="true" />
          </div>
          <dl className="fact-list">
            <div>
              <dt>Horas reales</dt>
              <dd>{duration(time.totalMinutes)}</dd>
            </div>
            <div>
              <dt>Mantenimiento este mes</dt>
              <dd>{duration(time.maintenanceMinutesCurrentMonth)}</dd>
            </div>
            <div>
              <dt>Beneficio por hora</dt>
              <dd>
                {productProfitability?.profitPerHourMinor !== null &&
                productProfitability?.profitPerHourMinor !== undefined &&
                productProfitability.currency
                  ? formatMoney(
                      productProfitability.profitPerHourMinor,
                      productProfitability.currency,
                    )
                  : "—"}
              </dd>
            </div>
            <div>
              <dt>Recuperación monetaria</dt>
              <dd>
                {productProfitability?.investmentRecoveryPercent === null ||
                productProfitability?.investmentRecoveryPercent === undefined
                  ? "—"
                  : `${productProfitability.investmentRecoveryPercent.toFixed(1)}%`}
              </dd>
            </div>
            {time.imputedCosts.map((item) => (
              <div key={item.currency}>
                <dt>Costo operativo {item.currency}</dt>
                <dd>{formatMoney(item.costMinor, item.currency)}</dd>
              </div>
            ))}
          </dl>
        </article>
        <article className="panel">
          <div className="panel__header">
            <div>
              <p className="eyebrow">Integraciones</p>
              <h2>Fuentes asociadas</h2>
            </div>
            <Link2 className="panel__symbol" aria-hidden="true" />
          </div>
          {mappings.length === 0 ? (
            <EmptyState
              title="Sin fuentes asociadas"
              description="Configura ámbitos desde Analytics o Revenue Center."
            />
          ) : (
            <div className="mapping-list">
              {mappings.map((mapping) => (
                <div key={mapping.id}>
                  <div>
                    <strong>{mapping.displayName}</strong>
                    <span>{mapping.sourceType}</span>
                  </div>
                  <code>{mapping.externalScope}</code>
                  <span
                    className={`connection-status connection-status--${mapping.verifiedAt ? "connected" : "disconnected"}`}
                  >
                    {mapping.verifiedAt ? "Verificada" : "Pendiente"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </article>
        <article className="panel">
          <div className="panel__header">
            <div>
              <p className="eyebrow">Roadmap</p>
              <h2>Tareas vinculadas</h2>
            </div>
            <Flag className="panel__symbol" aria-hidden="true" />
          </div>
          {tasks.length === 0 ? (
            <EmptyState
              description="Puedes vincular tareas desde el roadmap."
              title="Sin tareas asociadas"
            />
          ) : (
            <div className="detail-task-list">
              {tasks.map((task) => (
                <div className="detail-task" key={task.id}>
                  <div>
                    <PriorityBadge value={task.priority} />
                    <TaskStatusBadge value={task.status} />
                  </div>
                  <strong>{task.title}</strong>
                  <span>{formatDate(task.dueDate)}</span>
                </div>
              ))}
            </div>
          )}
        </article>
      </section>
    </div>
  );
}
