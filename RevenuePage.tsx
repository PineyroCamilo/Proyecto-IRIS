import { BadgeDollarSign, CalendarRange, MoveRight, Plus } from "lucide-react";
import { type FormEvent, useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { EmptyState, ErrorState, LoadingState, Modal, PageHeader } from "../components/Ui";
import { apiSend } from "../lib/api";
import { dateRangeForPreset, formatDate, formatMoney } from "../lib/format";
import { useApiData } from "../lib/hooks";
import type { AppOutletContext } from "../lib/session";
import type {
  Integration,
  Product,
  RevenueCenterData,
  RevenueRecord,
  RevenueStage,
  SourceMapping,
} from "../lib/types";

function RevenueMappingForm({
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
  const [unattributed, setUnattributed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const account = String(data.get("account")).trim();
    const filter = String(data.get("filter") ?? "").trim();
    setSaving(true);
    setError(null);
    try {
      await apiSend<SourceMapping>("/api/mappings", "POST", {
        productId: unattributed ? null : String(data.get("productId")),
        integrationId: String(data.get("integrationId")),
        sourceType: "revenue",
        scopeKey: filter ? `${account}/${filter.replace("==", ":")}` : account,
        externalScope: account,
        streamId: null,
        metricFamily: "adsense-estimated-earnings",
        allocationRule: unattributed ? "unattributed" : "direct",
        config: { account, filter: filter || undefined, currency: String(data.get("currency")) },
      });
      onSaved();
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "No se pudo registrar la fuente de ingresos.",
      );
    } finally {
      setSaving(false);
    }
  }
  return (
    <Modal
      title="Asociar ámbito de AdSense"
      description="Una atribución directa exige un filtro verificable. IRIS no distribuye ingresos sin evidencia."
      onClose={onClose}
    >
      <form className="form-grid" onSubmit={submit}>
        <label>
          <span>Proveedor</span>
          <select name="integrationId" required>
            {integrations
              .filter((item) => item.provider === "adsense")
              .map((item) => (
                <option key={item.id} value={item.id}>
                  {item.displayName}
                </option>
              ))}
          </select>
        </label>
        <label>
          <span>Moneda del informe</span>
          <select name="currency">
            <option value="USD">USD</option>
            <option value="UYU">UYU</option>
          </select>
        </label>
        <label className="field-span-2">
          <span>Cuenta</span>
          <input
            name="account"
            pattern="accounts/[A-Za-z0-9-]+"
            placeholder="accounts/pub-123456789"
            required
          />
        </label>
        <label className="field-span-2">
          <span>Filtro de atribución</span>
          <input
            disabled={unattributed}
            name="filter"
            placeholder="URL_CHANNEL_ID==ca-pub-...:channel"
            required={!unattributed}
          />
        </label>
        <label className="field-span-2">
          <span>Producto</span>
          <select disabled={unattributed} name="productId" required={!unattributed}>
            {products.map((product) => (
              <option key={product.id} value={product.id}>
                {product.code} · {product.name}
              </option>
            ))}
          </select>
        </label>
        <label className="check-field field-span-2">
          <input
            checked={unattributed}
            onChange={(event) => setUnattributed(event.target.checked)}
            type="checkbox"
          />
          <span>Mantener estos ingresos separados como no atribuidos</span>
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
            {saving ? "Guardando…" : "Guardar ámbito"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function RevenuePage() {
  const { canWrite } = useOutletContext<AppOutletContext>();
  const initial = useMemo(() => dateRangeForPreset("month"), []);
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to);
  const [product, setProduct] = useState("");
  const [provider, setProvider] = useState("");
  const [offset, setOffset] = useState(0);
  const [showMapping, setShowMapping] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const params = new URLSearchParams({ from, to, limit: "50", offset: String(offset) });
  if (product) params.set("product", product);
  if (provider) params.set("provider", provider);
  const center = useApiData<RevenueCenterData>(`/api/revenue?${params}`);
  const products = useApiData<Product[]>("/api/products");
  const integrations = useApiData<Integration[]>("/api/integrations");

  async function transition(record: RevenueRecord, stage: RevenueStage) {
    const reason = window.prompt(`Motivo para cambiar ${record.externalId} a ${stage}:`);
    if (!reason) return;
    setError(null);
    try {
      await apiSend<RevenueRecord>(`/api/revenue/${record.id}/stage`, "PUT", { stage, reason });
      center.reload();
    } catch (reasonError) {
      setError(reasonError instanceof Error ? reasonError.message : "No se pudo cambiar la etapa.");
    }
  }

  return (
    <div className="page">
      <PageHeader
        eyebrow="Revenue intelligence"
        title="Revenue Center"
        description="Ingresos sincronizados por estado contable, moneda y atribución verificable, sin doble contabilización."
        actions={
          canWrite && (
            <button
              className="button button--primary"
              onClick={() => setShowMapping(true)}
              type="button"
            >
              <Plus aria-hidden="true" /> Asociar ingresos
            </button>
          )
        }
      />
      <section className="panel compact-filters">
        <CalendarRange aria-hidden="true" />
        <label>
          <span>Desde</span>
          <input
            type="date"
            value={from}
            onChange={(event) => {
              setFrom(event.target.value);
              setOffset(0);
            }}
          />
        </label>
        <label>
          <span>Hasta</span>
          <input
            type="date"
            value={to}
            onChange={(event) => {
              setTo(event.target.value);
              setOffset(0);
            }}
          />
        </label>
        <label>
          <span>Producto</span>
          <select
            value={product}
            onChange={(event) => {
              setProduct(event.target.value);
              setOffset(0);
            }}
          >
            <option value="">Todos</option>
            {products.data?.map((item) => (
              <option key={item.id} value={item.id}>
                {item.code} · {item.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Proveedor</span>
          <select
            value={provider}
            onChange={(event) => {
              setProvider(event.target.value);
              setOffset(0);
            }}
          >
            <option value="">Todos</option>
            <option value="adsense">AdSense</option>
            <option value="manual">Manual</option>
          </select>
        </label>
      </section>
      {center.loading && <LoadingState label="Consolidando ingresos" />}
      {center.error && <ErrorState message={center.error} retry={center.reload} />}
      {error && (
        <div className="inline-alert" role="alert">
          {error}
        </div>
      )}
      {center.data && (
        <>
          <section className="revenue-summary-grid">
            {center.data.summary.map((summary) => (
              <article className="revenue-summary-card" key={summary.currency}>
                <div>
                  <BadgeDollarSign aria-hidden="true" />
                  <span>{summary.currency}</span>
                </div>
                <dl>
                  <div>
                    <dt>Estimados</dt>
                    <dd>{formatMoney(summary.estimatedMinor, summary.currency)}</dd>
                  </div>
                  <div>
                    <dt>Confirmados</dt>
                    <dd>{formatMoney(summary.confirmedMinor, summary.currency)}</dd>
                  </div>
                  <div>
                    <dt>Cobrados</dt>
                    <dd>{formatMoney(summary.receivedMinor, summary.currency)}</dd>
                  </div>
                  <div>
                    <dt>Sin atribuir</dt>
                    <dd>{formatMoney(summary.unattributedMinor, summary.currency)}</dd>
                  </div>
                </dl>
              </article>
            ))}
          </section>
          {center.data.records.total === 0 ? (
            <section className="panel">
              <EmptyState
                title="Sin ingresos para este período"
                description="Las métricas desconocidas se mantienen vacías; no se representan como cero."
              />
            </section>
          ) : (
            <section className="panel">
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Fecha</th>
                      <th>Producto / atribución</th>
                      <th>Proveedor</th>
                      <th>Etapa</th>
                      <th>Importe</th>
                      <th>Transición</th>
                    </tr>
                  </thead>
                  <tbody>
                    {center.data.records.items.map((record) => (
                      <tr key={record.id}>
                        <td>{formatDate(record.revenueDate)}</td>
                        <td>
                          <strong>
                            {record.productCode
                              ? `${record.productCode} · ${record.productName}`
                              : "Sin atribuir"}
                          </strong>
                          <span className="cell-subtitle mono">{record.externalScope}</span>
                        </td>
                        <td>{record.provider}</td>
                        <td>
                          <span className={`badge badge--${record.stage}`}>{record.stage}</span>
                        </td>
                        <td className="money money--revenue">
                          {formatMoney(record.amountMinor, record.currency)}
                        </td>
                        <td>
                          {canWrite && record.stage !== "received" && (
                            <button
                              className="button button--ghost button--small"
                              onClick={() =>
                                transition(
                                  record,
                                  record.stage === "estimated" ? "confirmed" : "received",
                                )
                              }
                              type="button"
                            >
                              {record.stage === "estimated" ? "Confirmar" : "Marcar cobrado"}
                              <MoveRight aria-hidden="true" />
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
                  {offset + 1}–
                  {Math.min(offset + center.data.records.limit, center.data.records.total)} de{" "}
                  {center.data.records.total}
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
                    disabled={offset + 50 >= center.data.records.total}
                    onClick={() => setOffset(offset + 50)}
                    type="button"
                  >
                    Siguiente
                  </button>
                </div>
              </div>
            </section>
          )}
        </>
      )}
      {showMapping && products.data && integrations.data && (
        <RevenueMappingForm
          products={products.data}
          integrations={integrations.data}
          onClose={() => setShowMapping(false)}
          onSaved={() => {
            setShowMapping(false);
            center.reload();
          }}
        />
      )}
    </div>
  );
}
