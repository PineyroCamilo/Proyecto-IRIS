import { Archive, Globe2, Plus, SquarePen } from "lucide-react";
import { type FormEvent, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { BrandGlyph } from "../components/Branding";
import { EmptyState, ErrorState, LoadingState, Modal, PageHeader } from "../components/Ui";
import { apiSend } from "../lib/api";
import { useApiData } from "../lib/hooks";
import type { AppOutletContext } from "../lib/session";
import type { Brand } from "../lib/types";

function BrandForm({
  brand,
  onClose,
  onSaved,
}: {
  brand: Brand | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const payload = {
      name: String(data.get("name")),
      slug: String(data.get("slug")),
      color: String(data.get("color")),
      domain: String(data.get("domain") ?? "").trim() || null,
      description: String(data.get("description") ?? ""),
    };
    setSaving(true);
    setError(null);
    try {
      await apiSend<Brand>(
        brand ? `/api/brands/${brand.id}` : "/api/brands",
        brand ? "PUT" : "POST",
        payload,
      );
      onSaved();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No se pudo guardar la marca.");
    } finally {
      setSaving(false);
    }
  }
  return (
    <Modal onClose={onClose} title={brand ? `Editar ${brand.name}` : "Nueva marca"}>
      <form className="form-grid" onSubmit={submit}>
        <label>
          <span>Nombre</span>
          <input defaultValue={brand?.name ?? ""} maxLength={80} name="name" required />
        </label>
        <label>
          <span>Slug</span>
          <input
            defaultValue={brand?.slug ?? ""}
            maxLength={80}
            name="slug"
            pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
            required
          />
        </label>
        <label>
          <span>Color</span>
          <input defaultValue={brand?.color ?? "#173C32"} name="color" type="color" />
        </label>
        <label>
          <span>Dominio</span>
          <input
            defaultValue={brand?.domain ?? ""}
            maxLength={255}
            name="domain"
            placeholder="ejemplo.com"
          />
        </label>
        <label className="field-span-2">
          <span>Descripción</span>
          <textarea
            defaultValue={brand?.description ?? ""}
            maxLength={600}
            name="description"
            rows={4}
          />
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
            {saving ? "Guardando…" : "Guardar marca"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function BrandsPage() {
  const { canWrite } = useOutletContext<AppOutletContext>();
  const brands = useApiData<Brand[]>("/api/brands");
  const [editing, setEditing] = useState<Brand | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  async function archive(brand: Brand) {
    if (
      !window.confirm(`¿Archivar ${brand.name}? Solo es posible si no conserva productos activos.`)
    )
      return;
    setError(null);
    try {
      await apiSend<{ ok: true }>(`/api/brands/${brand.id}`, "DELETE");
      brands.reload();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No se pudo archivar la marca.");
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
              <Plus aria-hidden="true" /> Nueva marca
            </button>
          )
        }
        description="Identidad, dominio y portafolio de cada unidad del ecosistema."
        eyebrow="Brand architecture"
        title="Marcas"
      />
      {brands.loading && <LoadingState label="Cargando marcas" />}
      {brands.error && <ErrorState message={brands.error} retry={brands.reload} />}
      {error && (
        <div className="inline-alert" role="alert">
          {error}
        </div>
      )}
      {brands.data?.length === 0 && (
        <EmptyState
          description="Crea una marca para empezar a organizar productos."
          title="Todavía no hay marcas"
        />
      )}
      <section className="brands-page-grid">
        {brands.data?.map((brand) => (
          <article className={`brand-profile brand-profile--${brand.slug}`} key={brand.id}>
            <div className="brand-profile__top">
              <div className="brand-profile__glyph">
                <BrandGlyph slug={brand.slug} />
              </div>
              {canWrite && (
                <div className="row-actions">
                  <button
                    aria-label={`Editar ${brand.name}`}
                    className="icon-button"
                    onClick={() => setEditing(brand)}
                    type="button"
                  >
                    <SquarePen aria-hidden="true" />
                  </button>
                  <button
                    aria-label={`Archivar ${brand.name}`}
                    className="icon-button icon-button--danger"
                    onClick={() => archive(brand)}
                    type="button"
                  >
                    <Archive aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
            <p className="eyebrow">{brand.slug}</p>
            <h2>{brand.name}</h2>
            <p>{brand.description}</p>
            <dl>
              <div>
                <dt>Productos</dt>
                <dd>{brand.productCount ?? 0}</dd>
              </div>
              <div>
                <dt>Publicados</dt>
                <dd>{brand.activeProductCount ?? 0}</dd>
              </div>
            </dl>
            <div className="brand-profile__domain">
              <Globe2 aria-hidden="true" />
              {brand.domain ?? "Sin dominio asignado"}
            </div>
          </article>
        ))}
      </section>
      {editing !== undefined && (
        <BrandForm
          brand={editing}
          onClose={() => setEditing(undefined)}
          onSaved={() => {
            setEditing(undefined);
            brands.reload();
          }}
        />
      )}
    </div>
  );
}
