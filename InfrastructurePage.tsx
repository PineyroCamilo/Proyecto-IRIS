import { Activity, Archive, CloudCog, ExternalLink, Plus, RefreshCw } from "lucide-react";
import { type FormEvent, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { EmptyState, ErrorState, LoadingState, Modal, PageHeader } from "../components/Ui";
import { apiSend } from "../lib/api";
import { formatDate, formatDateTime, formatMoney, parseMoneyToMinor } from "../lib/format";
import { useApiData } from "../lib/hooks";
import type { AppOutletContext } from "../lib/session";
import type { Brand, HealthCheck, InfrastructureAsset, Product } from "../lib/types";

const assetLabels: Record<InfrastructureAsset["assetType"], string> = {
  domain: "Dominio",
  repository: "Repositorio GitHub",
  production_url: "URL de producción",
  staging_url: "Entorno de prueba",
  cloudflare_service: "Servicio Cloudflare",
};

function InfrastructureForm({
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
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const cost = String(data.get("cost") ?? "").trim();
    const costMinor = cost ? parseMoneyToMinor(cost) : null;
    if (cost && costMinor === null) {
      setError("El costo recurrente no es válido.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await apiSend<InfrastructureAsset>("/api/infrastructure", "POST", {
        productId: String(data.get("productId") ?? "") || null,
        brandId: String(data.get("brandId") ?? "") || null,
        assetType: String(data.get("assetType")),
        name: String(data.get("name")),
        url: String(data.get("url") ?? "").trim() || null,
        environment: String(data.get("environment")),
        recurringCostMinor: costMinor,
        currency: costMinor === null ? null : String(data.get("currency")),
        renewalDate: String(data.get("renewalDate") ?? "") || null,
        notes: String(data.get("notes") ?? ""),
      });
      onSaved();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No se pudo registrar el activo.");
    } finally {
      setSaving(false);
    }
  }
  return (
    <Modal
      title="Registrar activo"
      description="IRIS solo documentará y comprobará el activo; no modificará infraestructura externa."
      onClose={onClose}
    >
      <form className="form-grid" onSubmit={submit}>
        <label>
          <span>Tipo</span>
          <select name="assetType">
            {Object.entries(assetLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Entorno</span>
          <select name="environment">
            <option value="production">Producción</option>
            <option value="staging">Pruebas</option>
            <option value="development">Desarrollo</option>
          </select>
        </label>
        <label className="field-span-2">
          <span>Nombre</span>
          <input maxLength={160} name="name" required />
        </label>
        <label className="field-span-2">
          <span>URL HTTPS pública (opcional)</span>
          <input name="url" placeholder="https://..." type="url" />
        </label>
        <label>
          <span>Producto (opcional)</span>
          <select name="productId">
            <option value="">Ninguno</option>
            {products.map((item) => (
              <option key={item.id} value={item.id}>
                {item.code} · {item.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Marca (opcional)</span>
          <select name="brandId">
            <option value="">Ninguna</option>
            {brands.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Costo recurrente</span>
          <input inputMode="decimal" name="cost" placeholder="0.00" />
        </label>
        <label>
          <span>Moneda</span>
          <select name="currency">
            <option value="USD">USD</option>
            <option value="UYU">UYU</option>
          </select>
        </label>
        <label className="field-span-2">
          <span>Fecha de renovación</span>
          <input name="renewalDate" type="date" />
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
            {saving ? "Guardando…" : "Registrar activo"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function InfrastructurePage() {
  const { canWrite } = useOutletContext<AppOutletContext>();
  const assets = useApiData<InfrastructureAsset[]>("/api/infrastructure");
  const products = useApiData<Product[]>("/api/products");
  const brands = useApiData<Brand[]>("/api/brands");
  const [showForm, setShowForm] = useState(false);
  const [working, setWorking] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  async function check(asset: InfrastructureAsset) {
    setWorking(asset.id);
    setError(null);
    try {
      await apiSend<HealthCheck>(`/api/infrastructure/${asset.id}/check`, "POST");
      assets.reload();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No se pudo comprobar la URL.");
    } finally {
      setWorking(null);
    }
  }
  async function archive(asset: InfrastructureAsset) {
    if (!window.confirm(`¿Archivar ${asset.name}?`)) return;
    try {
      await apiSend<{ ok: true }>(`/api/infrastructure/${asset.id}`, "DELETE");
      assets.reload();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No se pudo archivar el activo.");
    }
  }
  return (
    <div className="page">
      <PageHeader
        eyebrow="Infrastructure registry"
        title="Infraestructura"
        description="Inventario privado de dominios, repositorios, entornos, servicios, disponibilidad y renovaciones."
        actions={
          canWrite && (
            <button
              className="button button--primary"
              onClick={() => setShowForm(true)}
              type="button"
            >
              <Plus aria-hidden="true" /> Registrar activo
            </button>
          )
        }
      />
      <div className="notice-card">
        <CloudCog aria-hidden="true" />
        <div>
          <strong>Observación sin mutación externa</strong>
          <p>
            Las comprobaciones usan solicitudes HTTPS de solo lectura. IRIS no cambia DNS,
            repositorios ni servicios Cloudflare desde este módulo.
          </p>
        </div>
      </div>
      {assets.loading && <LoadingState label="Cargando inventario técnico" />}
      {assets.error && <ErrorState message={assets.error} retry={assets.reload} />}
      {error && (
        <div className="inline-alert" role="alert">
          {error}
        </div>
      )}
      {assets.data?.length === 0 && (
        <section className="panel">
          <EmptyState
            title="Sin activos registrados"
            description="Documenta dominios, URLs, repositorios y servicios sin entregar credenciales."
          />
        </section>
      )}
      {assets.data && assets.data.length > 0 && (
        <section className="infrastructure-grid">
          {assets.data.map((asset) => (
            <article className="infrastructure-card" key={asset.id}>
              <div className="infrastructure-card__head">
                <div>
                  <p className="eyebrow">
                    {assetLabels[asset.assetType]} · {asset.environment}
                  </p>
                  <h2>{asset.name}</h2>
                </div>
                <span className={`health health--${asset.latestCheck?.status ?? "unknown"}`}>
                  <Activity aria-hidden="true" />
                  {asset.latestCheck?.status ?? "sin comprobar"}
                </span>
              </div>
              <p>
                {asset.productCode
                  ? `${asset.productCode} · ${asset.productName}`
                  : (asset.brandName ?? "Ámbito corporativo")}
              </p>
              <dl>
                <div>
                  <dt>Última comprobación</dt>
                  <dd>{formatDateTime(asset.latestCheck?.checkedAt ?? null)}</dd>
                </div>
                <div>
                  <dt>Respuesta</dt>
                  <dd>
                    {asset.latestCheck?.httpStatus ?? "—"}
                    {asset.latestCheck?.latencyMs !== null &&
                    asset.latestCheck?.latencyMs !== undefined
                      ? ` · ${asset.latestCheck.latencyMs} ms`
                      : ""}
                  </dd>
                </div>
                <div>
                  <dt>Costo recurrente</dt>
                  <dd>
                    {asset.recurringCostMinor === null || asset.currency === null
                      ? "—"
                      : formatMoney(asset.recurringCostMinor, asset.currency)}
                  </dd>
                </div>
                <div>
                  <dt>Renovación</dt>
                  <dd>{formatDate(asset.renewalDate)}</dd>
                </div>
              </dl>
              <div className="infrastructure-card__actions">
                {asset.url && (
                  <a
                    className="icon-button"
                    aria-label="Abrir activo"
                    href={asset.url}
                    rel="noreferrer"
                    target="_blank"
                  >
                    <ExternalLink aria-hidden="true" />
                  </a>
                )}
                {canWrite && asset.url && (
                  <button
                    className="button button--ghost"
                    disabled={working === asset.id}
                    onClick={() => check(asset)}
                    type="button"
                  >
                    <RefreshCw aria-hidden="true" />
                    {working === asset.id ? "Comprobando…" : "Comprobar"}
                  </button>
                )}
                {canWrite && (
                  <button
                    className="icon-button icon-button--danger"
                    aria-label="Archivar activo"
                    onClick={() => archive(asset)}
                    type="button"
                  >
                    <Archive aria-hidden="true" />
                  </button>
                )}
              </div>
            </article>
          ))}
        </section>
      )}
      {showForm && products.data && brands.data && (
        <InfrastructureForm
          products={products.data}
          brands={brands.data}
          onClose={() => setShowForm(false)}
          onSaved={() => {
            setShowForm(false);
            assets.reload();
          }}
        />
      )}
    </div>
  );
}
