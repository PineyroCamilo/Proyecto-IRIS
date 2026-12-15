import { Cable, CheckCircle2, CircleOff, Clock3, ShieldCheck } from "lucide-react";
import { EmptyState, ErrorState, LoadingState, PageHeader } from "../components/Ui";
import { formatDateTime } from "../lib/format";
import { useApiData } from "../lib/hooks";
import type { Integration } from "../lib/types";

const providerNotes: Record<string, string> = {
  ga4: "Contrato de lectura agregada: vistas, sesiones y usuarios activos por propiedad. No sumar usuarios entre propiedades.",
  adsense:
    "Contrato de lectura de reportes: ingresos estimados por ámbitos no superpuestos, con conciliación y bucket sin atribuir.",
  admob:
    "Reservado para la fase C, cuando existan aplicaciones móviles y unidades publicitarias verificadas.",
};

export function IntegrationsPage() {
  const integrations = useApiData<Integration[]>("/api/integrations");
  return (
    <div className="page">
      <PageHeader
        description="Contratos preparados, conexiones externas desactivadas hasta contar con autorización y cuentas reales."
        eyebrow="Automation & data sources"
        title="Integraciones"
      />
      <div className="notice-card">
        <ShieldCheck aria-hidden="true" />
        <div>
          <strong>Estado honesto por diseño</strong>
          <p>
            “Sin conectar” significa que no se consultan APIs, no existen sincronizaciones y ningún
            cero se presenta como dato medido.
          </p>
        </div>
      </div>
      {integrations.loading && <LoadingState label="Consultando catálogo de integraciones" />}
      {integrations.error && (
        <ErrorState message={integrations.error} retry={integrations.reload} />
      )}
      {integrations.data?.length === 0 && (
        <EmptyState
          description="Los proveedores se agregarán mediante migraciones controladas."
          title="No hay integraciones registradas"
        />
      )}
      <section className="integration-grid">
        {integrations.data?.map((item) => (
          <article className="integration-card" key={item.id}>
            <div className="integration-card__head">
              <div className="integration-card__icon">
                <Cable aria-hidden="true" />
              </div>
              <div>
                <p className="eyebrow">{item.provider}</p>
                <h2>{item.displayName}</h2>
              </div>
              <span className={`connection-status connection-status--${item.status}`}>
                {item.status === "connected" ? (
                  <CheckCircle2 aria-hidden="true" />
                ) : (
                  <CircleOff aria-hidden="true" />
                )}
                {item.status === "connected" ? "Conectada" : "Sin conectar"}
              </span>
            </div>
            <p>{providerNotes[item.provider] ?? "Adaptador registrado sin conexión activa."}</p>
            <dl>
              <div>
                <dt>Modo</dt>
                <dd>{String(item.config.mode ?? "sin definir")}</dd>
              </div>
              <div>
                <dt>Contrato</dt>
                <dd>v{String(item.config.contractVersion ?? "—")}</dd>
              </div>
              <div>
                <dt>
                  <Clock3 aria-hidden="true" /> Último éxito
                </dt>
                <dd>{formatDateTime(item.lastSuccessAt)}</dd>
              </div>
            </dl>
            <button className="button button--disabled" disabled type="button">
              Requiere autorización externa
            </button>
          </article>
        ))}
      </section>
    </div>
  );
}
