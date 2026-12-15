import {
  Archive,
  ArrowDownRight,
  ArrowUpRight,
  CalendarRange,
  Plus,
  WalletCards,
} from "lucide-react";
import { type FormEvent, useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { EmptyState, ErrorState, LoadingState, Modal, PageHeader } from "../components/Ui";
import { apiSend } from "../lib/api";
import { dateRangeForPreset, formatDate, formatMoney, parseMoneyToMinor } from "../lib/format";
import { useApiData } from "../lib/hooks";
import type { AppOutletContext } from "../lib/session";
import type {
  Brand,
  CurrencySummary,
  LedgerEntry,
  LedgerKind,
  PagedResult,
  Product,
} from "../lib/types";

function LedgerForm({
  brands,
  products,
  onClose,
  onSaved,
}: {
  brands: Brand[];
  products: Product[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [kind, setKind] = useState<LedgerKind>("revenue");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const amountMinor = parseMoneyToMinor(String(data.get("amount")));
    if (!amountMinor) {
      setError("Ingresa un importe positivo con hasta dos decimales.");
      return;
    }
    const productId = String(data.get("productId") ?? "") || null;
    const brandId = productId ? null : String(data.get("brandId") ?? "") || null;
    const payload = {
      productId,
      brandId,
      kind,
      stage: String(data.get("stage")),
      amountMinor,
      currency: String(data.get("currency")),
      entryDate: String(data.get("entryDate")),
      description: String(data.get("description")),
    };
    setSaving(true);
    setError(null);
    try {
      await apiSend<LedgerEntry>("/api/ledger", "POST", payload);
      onSaved();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No se pudo registrar el movimiento.");
    } finally {
      setSaving(false);
    }
  }
  return (
    <Modal
      description="Los importes se guardan en unidades menores y nunca se convierten sin una tasa explícita."
      onClose={onClose}
      title="Registrar movimiento"
    >
      <form className="form-grid" onSubmit={submit}>
        <label>
          <span>Tipo</span>
          <select
            name="kind"
            onChange={(event) => setKind(event.target.value as LedgerKind)}
            value={kind}
          >
            <option value="revenue">Ingreso</option>
            <option value="expense">Gasto</option>
          </select>
        </label>
        <label>
          <span>Estado</span>
          <select name="stage">
            {kind === "revenue" ? (
              <>
                <option value="estimated">Estimado</option>
                <option value="confirmed">Confirmado</option>
                <option value="received">Cobrado</option>
              </>
            ) : (
              <>
                <option value="estimated">Estimado</option>
                <option value="confirmed">Confirmado</option>
                <option value="paid">Pagado</option>
              </>
            )}
          </select>
        </label>
        <label>
          <span>Importe</span>
          <input inputMode="decimal" name="amount" placeholder="100.00" required />
        </label>
        <label>
          <span>Moneda</span>
          <select name="currency">
            <option value="USD">USD</option>
            <option value="UYU">UYU</option>
          </select>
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
          <span>Marca (si no hay producto)</span>
          <select defaultValue={brands[0]?.id} name="brandId">
            <option value="">Seleccionar</option>
            {brands.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field-span-2">
          <span>Producto (opcional)</span>
          <select name="productId">
            <option value="">Movimiento de marca</option>
            {products.map((item) => (
              <option key={item.id} value={item.id}>
                {item.code} · {item.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field-span-2">
          <span>Descripción</span>
          <input maxLength={500} name="description" required />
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
            {saving ? "Registrando…" : "Registrar movimiento"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function FinancePage() {
  const { canWrite } = useOutletContext<AppOutletContext>();
  const initialRange = useMemo(() => dateRangeForPreset("month"), []);
  const [from, setFrom] = useState(initialRange.from);
  const [to, setTo] = useState(initialRange.to);
  const [currency, setCurrency] = useState("");
  const [offset, setOffset] = useState(0);
  const [showForm, setShowForm] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const params = new URLSearchParams({ from, to });
  if (currency) params.set("currency", currency);
  params.set("limit", "50");
  params.set("offset", String(offset));
  const ledger = useApiData<PagedResult<LedgerEntry>>(`/api/ledger?${params.toString()}`);
  const summaryParams = new URLSearchParams({ from, to });
  if (currency) summaryParams.set("currency", currency);
  const totals = useApiData<CurrencySummary[]>(`/api/finance?${summaryParams.toString()}`);
  const brands = useApiData<Brand[]>("/api/brands");
  const products = useApiData<Product[]>("/api/products");

  async function archive(entry: LedgerEntry) {
    if (!window.confirm("¿Archivar este movimiento? Permanecerá en el historial de auditoría."))
      return;
    setActionError(null);
    try {
      await apiSend<{ ok: true }>(`/api/ledger/${entry.id}`, "DELETE");
      ledger.reload();
      totals.reload();
    } catch (reason) {
      setActionError(
        reason instanceof Error ? reason.message : "No se pudo archivar el movimiento.",
      );
    }
  }

  return (
    <div className="page">
      <PageHeader
        actions={
          canWrite && (
            <button
              className="button button--primary"
              onClick={() => setShowForm(true)}
              type="button"
            >
              <Plus aria-hidden="true" /> Registrar movimiento
            </button>
          )
        }
        description="Ingresos y gastos manuales, separados por moneda y etapa contable."
        eyebrow="Financial operations"
        title="Finanzas"
      />
      <section className="panel compact-filters">
        <CalendarRange aria-hidden="true" />
        <label>
          <span>Desde</span>
          <input
            onChange={(event) => {
              setFrom(event.target.value);
              setOffset(0);
            }}
            type="date"
            value={from}
          />
        </label>
        <label>
          <span>Hasta</span>
          <input
            onChange={(event) => {
              setTo(event.target.value);
              setOffset(0);
            }}
            type="date"
            value={to}
          />
        </label>
        <label>
          <span>Moneda</span>
          <select
            onChange={(event) => {
              setCurrency(event.target.value);
              setOffset(0);
            }}
            value={currency}
          >
            <option value="">Todas (sin sumar)</option>
            <option value="USD">USD</option>
            <option value="UYU">UYU</option>
          </select>
        </label>
      </section>
      {ledger.loading && <LoadingState label="Consultando movimientos" />}
      {ledger.error && <ErrorState message={ledger.error} retry={ledger.reload} />}
      {actionError && (
        <div className="inline-alert" role="alert">
          {actionError}
        </div>
      )}
      {totals.data && totals.data.length > 0 && (
        <section className="finance-cards">
          {totals.data.map((item) => (
            <article className="finance-card" key={item.currency}>
              <div className="finance-card__head">
                <WalletCards aria-hidden="true" />
                <span>{item.currency}</span>
              </div>
              <strong>{formatMoney(item.operatingResultMinor, item.currency)}</strong>
              <p>Resultado operativo sobre todos los registros</p>
              <dl>
                <div>
                  <dt>
                    <ArrowUpRight aria-hidden="true" /> Ingresos
                  </dt>
                  <dd>{formatMoney(item.revenueRecognizedMinor, item.currency)}</dd>
                </div>
                <div>
                  <dt>
                    <ArrowDownRight aria-hidden="true" /> Gastos
                  </dt>
                  <dd>{formatMoney(item.expenseRecognizedMinor, item.currency)}</dd>
                </div>
                <div>
                  <dt>Estimaciones</dt>
                  <dd>
                    {formatMoney(
                      item.revenueEstimatedMinor - item.expenseEstimatedMinor,
                      item.currency,
                    )}
                  </dd>
                </div>
              </dl>
            </article>
          ))}
        </section>
      )}
      {ledger.data?.total === 0 && (
        <EmptyState
          action={
            canWrite && (
              <button
                className="button button--primary"
                onClick={() => setShowForm(true)}
                type="button"
              >
                Registrar el primero
              </button>
            )
          }
          description="El tablero mostrará datos financieros únicamente cuando existan movimientos persistidos."
          title="Sin movimientos en este período"
        />
      )}
      {ledger.data && ledger.data.total > 0 && (
        <section className="panel">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Concepto</th>
                  <th>Ámbito</th>
                  <th>Etapa</th>
                  <th>Importe</th>
                  <th>
                    <span className="sr-only">Acciones</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {ledger.data.items.map((entry) => (
                  <tr key={entry.id}>
                    <td>{formatDate(entry.entryDate)}</td>
                    <td>
                      <strong>{entry.description}</strong>
                      <span className="cell-subtitle">
                        {entry.kind === "revenue" ? "Ingreso" : "Gasto"} · {entry.source}
                      </span>
                    </td>
                    <td>
                      {entry.productCode
                        ? `${entry.productCode} · ${entry.productName}`
                        : entry.brandName}
                    </td>
                    <td>
                      <span className={`badge badge--${entry.stage}`}>{entry.stage}</span>
                    </td>
                    <td className={`money money--${entry.kind}`}>
                      {entry.kind === "expense" ? "−" : "+"}
                      {formatMoney(entry.amountMinor, entry.currency)}
                    </td>
                    <td>
                      {canWrite && (
                        <button
                          aria-label="Archivar movimiento"
                          className="icon-button icon-button--danger"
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
              {offset + 1}–{Math.min(offset + ledger.data.limit, ledger.data.total)} de{" "}
              {ledger.data.total}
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
                disabled={offset + 50 >= ledger.data.total}
                onClick={() => setOffset(offset + 50)}
                type="button"
              >
                Siguiente
              </button>
            </div>
          </div>
        </section>
      )}
      {showForm && brands.data && products.data && (
        <LedgerForm
          brands={brands.data}
          onClose={() => setShowForm(false)}
          onSaved={() => {
            setShowForm(false);
            ledger.reload();
            totals.reload();
          }}
          products={products.data}
        />
      )}
    </div>
  );
}
