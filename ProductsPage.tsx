import { Archive, ExternalLink, Filter, Plus, Search, SquarePen } from "lucide-react";
import { type FormEvent, useMemo, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import {
  EmptyState,
  ErrorState,
  LifecycleBadge,
  LoadingState,
  Modal,
  PageHeader,
} from "../components/Ui";
import { apiSend } from "../lib/api";
import { lifecycleLabels } from "../lib/format";
import { useApiData } from "../lib/hooks";
import type { AppOutletContext } from "../lib/session";
import type { Brand, Lifecycle, Product } from "../lib/types";

const lifecycleOptions = Object.entries(lifecycleLabels) as [Lifecycle, string][];

function ProductForm({
  product,
  brands,
  onClose,
  onSaved,
}: {
  product: Product | null;
  brands: Brand[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const payload: Record<string, unknown> = {
      brandId: String(data.get("brandId")),
      name: String(data.get("name")),
      lifecycle: String(data.get("lifecycle")),
      platform: String(data.get("platform")),
      url: String(data.get("url") ?? "").trim() || null,
      monetization: String(data.get("monetization") ?? ""),
      owner: String(data.get("owner") ?? "").trim() || null,
      notes: String(data.get("notes") ?? ""),
      description: String(data.get("description") ?? ""),
      launchDate: String(data.get("launchDate") ?? "") || null,
      autonomyScore: String(data.get("autonomyScore") ?? "")
        ? Number(data.get("autonomyScore"))
        : null,
    };
    if (!product) payload.code = String(data.get("code"));
    setSaving(true);
    setError(null);
    try {
      await apiSend<Product>(
        product ? `/api/products/${product.id}` : "/api/products",
        product ? "PUT" : "POST",
        payload,
      );
      onSaved();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No se pudo guardar el producto.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      description={
        product
          ? "El código permanente no puede modificarse."
          : "El código quedará bloqueado después del alta."
      }
      onClose={onClose}
      title={product ? `Editar ${product.name}` : "Nuevo producto"}
    >
      <form className="form-grid" onSubmit={submit}>
        <label>
          <span>Marca</span>
          <select defaultValue={product?.brandId ?? brands[0]?.id} name="brandId" required>
            {brands.map((brand) => (
              <option key={brand.id} value={brand.id}>
                {brand.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Código permanente</span>
          <input
            defaultValue={product?.code ?? ""}
            disabled={Boolean(product)}
            name="code"
            pattern="[A-Za-z]{2,4}-[0-9]{3}"
            placeholder="OP-007"
            required
          />
        </label>
        <label className="field-span-2">
          <span>Nombre</span>
          <input defaultValue={product?.name ?? ""} maxLength={120} name="name" required />
        </label>
        <label className="field-span-2">
          <span>Descripción ejecutiva</span>
          <textarea
            defaultValue={product?.description ?? ""}
            maxLength={2000}
            name="description"
            rows={3}
          />
        </label>
        <label>
          <span>Estado de ciclo</span>
          <select defaultValue={product?.lifecycle ?? "planned"} name="lifecycle">
            {lifecycleOptions.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Plataforma</span>
          <select defaultValue={product?.platform ?? "web"} name="platform">
            <option value="web">Web</option>
            <option value="game">Juego</option>
            <option value="mobile">Móvil</option>
            <option value="service">Servicio</option>
          </select>
        </label>
        <label className="field-span-2">
          <span>URL</span>
          <input
            defaultValue={product?.url ?? ""}
            name="url"
            placeholder="https://..."
            type="url"
          />
        </label>
        <label className="field-span-2">
          <span>Modelo de ingresos</span>
          <input defaultValue={product?.monetization ?? ""} maxLength={160} name="monetization" />
        </label>
        <label className="field-span-2">
          <span>Responsable</span>
          <input defaultValue={product?.owner ?? ""} maxLength={120} name="owner" />
        </label>
        <label>
          <span>Fecha de lanzamiento</span>
          <input defaultValue={product?.launchDate ?? ""} name="launchDate" type="date" />
        </label>
        <label>
          <span>Autonomía (0–100)</span>
          <input
            defaultValue={product?.autonomyScore ?? ""}
            max="100"
            min="0"
            name="autonomyScore"
            type="number"
          />
        </label>
        <label className="field-span-2">
          <span>Notas</span>
          <textarea defaultValue={product?.notes ?? ""} maxLength={2000} name="notes" rows={4} />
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
            {saving ? "Guardando…" : "Guardar producto"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function ProductsPage() {
  const { canWrite } = useOutletContext<AppOutletContext>();
  const products = useApiData<Product[]>("/api/products");
  const brands = useApiData<Brand[]>("/api/brands");
  const [search, setSearch] = useState("");
  const [brand, setBrand] = useState("");
  const [lifecycle, setLifecycle] = useState("");
  const [editing, setEditing] = useState<Product | null | undefined>(undefined);
  const [actionError, setActionError] = useState<string | null>(null);

  const filtered = useMemo(
    () =>
      (products.data ?? []).filter((item) => {
        const term = search.trim().toLowerCase();
        return (
          (!term ||
            item.name.toLowerCase().includes(term) ||
            item.code.toLowerCase().includes(term)) &&
          (!brand || item.brandId === brand) &&
          (!lifecycle || item.lifecycle === lifecycle)
        );
      }),
    [products.data, search, brand, lifecycle],
  );

  async function archive(product: Product) {
    if (!window.confirm(`¿Archivar ${product.code} · ${product.name}? El historial se conservará.`))
      return;
    setActionError(null);
    try {
      await apiSend<{ ok: true }>(`/api/products/${product.id}`, "DELETE");
      products.reload();
      brands.reload();
    } catch (reason) {
      setActionError(reason instanceof Error ? reason.message : "No se pudo archivar el producto.");
    }
  }

  return (
    <div className="page">
      <PageHeader
        actions={
          canWrite && (
            <button
              className="button button--primary"
              onClick={() => setEditing(null)}
              type="button"
            >
              <Plus aria-hidden="true" /> Nuevo producto
            </button>
          )
        }
        description="Inventario editable con códigos permanentes, ciclo de vida y fuentes separadas."
        eyebrow="Portfolio management"
        title="Productos"
      />
      <section className="panel list-toolbar">
        <label className="search-field">
          <Search aria-hidden="true" />
          <input
            aria-label="Buscar productos"
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar por nombre o código"
            value={search}
          />
        </label>
        <div className="toolbar-select">
          <Filter aria-hidden="true" />
          <select
            aria-label="Filtrar por marca"
            onChange={(event) => setBrand(event.target.value)}
            value={brand}
          >
            <option value="">Todas las marcas</option>
            {brands.data?.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </div>
        <select
          aria-label="Filtrar por estado"
          onChange={(event) => setLifecycle(event.target.value)}
          value={lifecycle}
        >
          <option value="">Todos los estados</option>
          {lifecycleOptions.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </section>
      {products.loading && <LoadingState label="Cargando portafolio" />}
      {products.error && <ErrorState message={products.error} retry={products.reload} />}
      {actionError && (
        <div className="inline-alert" role="alert">
          {actionError}
        </div>
      )}
      {products.data && filtered.length === 0 && (
        <EmptyState
          description="Cambia los filtros o registra un nuevo producto."
          title="No hay productos para mostrar"
        />
      )}
      {filtered.length > 0 && (
        <section className="panel">
          <div className="table-wrap">
            <table className="products-table">
              <thead>
                <tr>
                  <th>Producto</th>
                  <th>Marca</th>
                  <th>Estado</th>
                  <th>Plataforma</th>
                  <th>Monetización</th>
                  <th>
                    <span className="sr-only">Acciones</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <Link className="product-cell" to={`/products/${item.id}`}>
                        <span className="product-cell__code">{item.code}</span>
                        <strong>{item.name}</strong>
                      </Link>
                    </td>
                    <td>
                      <span className="brand-dot" style={{ background: item.brandColor }} />
                      {item.brandName}
                    </td>
                    <td>
                      <LifecycleBadge value={item.lifecycle} />
                    </td>
                    <td>{item.platform}</td>
                    <td>{item.monetization || <span className="muted">Sin definir</span>}</td>
                    <td>
                      <div className="row-actions">
                        {item.url && (
                          <a
                            aria-label={`Abrir ${item.name}`}
                            className="icon-button"
                            href={item.url}
                            rel="noreferrer"
                            target="_blank"
                          >
                            <ExternalLink aria-hidden="true" />
                          </a>
                        )}
                        {canWrite && (
                          <>
                            <button
                              aria-label={`Editar ${item.name}`}
                              className="icon-button"
                              onClick={() => setEditing(item)}
                              type="button"
                            >
                              <SquarePen aria-hidden="true" />
                            </button>
                            <button
                              aria-label={`Archivar ${item.name}`}
                              className="icon-button icon-button--danger"
                              onClick={() => archive(item)}
                              type="button"
                            >
                              <Archive aria-hidden="true" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      {editing !== undefined && brands.data && (
        <ProductForm
          brands={brands.data}
          onClose={() => setEditing(undefined)}
          onSaved={() => {
            setEditing(undefined);
            products.reload();
            brands.reload();
          }}
          product={editing}
        />
      )}
    </div>
  );
}
