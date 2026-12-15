import { AlertTriangle, CheckCircle2, Clock3, Play, RefreshCw, ShieldAlert } from "lucide-react";
import { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { EmptyState, ErrorState, LoadingState, PageHeader } from "../components/Ui";
import { apiSend } from "../lib/api";
import { formatDateTime } from "../lib/format";
import { useApiData } from "../lib/hooks";
import type { AppOutletContext } from "../lib/session";
import type { Alert, AutomationData, SyncRun } from "../lib/types";

const providerDescriptions: Record<string, string> = {
  ga4: "Métricas de audiencia y actividad diaria mediante Google Analytics Data API.",
  adsense: "Ingresos estimados por ámbito verificable mediante Google AdSense.",
  admob: "Adaptador reservado para una incorporación futura; permanece desconectado.",
};

function RunStatus({ run }: { run: SyncRun }) {
  return (
    <span className={`run-status run-status--${run.status}`}>
      {run.status === "success"
        ? "Correcta"
        : run.status === "error"
          ? "Error"
          : run.status === "running"
            ? "En curso"
            : "Omitida"}
    </span>
  );
}

export function AutomationPage() {
  const { canWrite } = useOutletContext<AppOutletContext>();
  const automation = useApiData<AutomationData>("/api/automation");
  const [working, setWorking] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  async function sync(id: string) {
    setWorking(id);
    setError(null);
    try {
      await apiSend<SyncRun>(`/api/integrations/${id}/sync`, "POST");
      automation.reload();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No se pudo iniciar la sincronización.");
    } finally {
      setWorking(null);
    }
  }
  async function updateAlert(alert: Alert, status: "read" | "resolved") {
    setError(null);
    try {
      await apiSend<{ ok: true }>(`/api/alerts/${alert.id}`, "PATCH", { status });
      automation.reload();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No se pudo actualizar la alerta.");
    }
  }
  return (
    <div className="page">
      <PageHeader
        eyebrow="Operations automation"
        title="Automation Center"
        description="Sincronizaciones periódicas idempotentes, trazabilidad de ejecuciones y alertas operativas."
      />
      {automation.loading && <LoadingState label="Consultando operaciones automáticas" />}
      {automation.error && <ErrorState message={automation.error} retry={automation.reload} />}
      {error && (
        <div className="inline-alert" role="alert">
          {error}
        </div>
      )}
      {automation.data && (
        <>
          <section className="automation-grid">
            {automation.data.integrations.map((integration) => {
              const lastRun = automation.data?.runs.find(
                (item) => item.integrationId === integration.id,
              );
              return (
                <article className="automation-card" key={integration.id}>
                  <div className="automation-card__head">
                    <div className="integration-card__icon">
                      <RefreshCw aria-hidden="true" />
                    </div>
                    <div>
                      <p className="eyebrow">{integration.provider}</p>
                      <h2>{integration.displayName}</h2>
                    </div>
                    <span className={`connection-status connection-status--${integration.status}`}>
                      {integration.status}
                    </span>
                  </div>
                  <p>{providerDescriptions[integration.provider]}</p>
                  <dl>
                    <div>
                      <dt>Última correcta</dt>
                      <dd>{formatDateTime(integration.lastSuccessAt)}</dd>
                    </div>
                    <div>
                      <dt>Próxima prevista</dt>
                      <dd>{formatDateTime(lastRun?.nextScheduledAt ?? null)}</dd>
                    </div>
                    <div>
                      <dt>Último resultado</dt>
                      <dd>{lastRun ? <RunStatus run={lastRun} /> : "Sin ejecuciones"}</dd>
                    </div>
                  </dl>
                  {canWrite && integration.provider !== "admob" && (
                    <button
                      className="button button--ghost"
                      disabled={working === integration.id}
                      onClick={() => sync(integration.id)}
                      type="button"
                    >
                      <Play aria-hidden="true" />
                      {working === integration.id ? "Sincronizando…" : "Sincronizar ahora"}
                    </button>
                  )}
                </article>
              );
            })}
          </section>
          <section className="operations-grid">
            <article className="panel">
              <div className="panel__header">
                <div>
                  <p className="eyebrow">Registro de ejecución</p>
                  <h2>Últimas sincronizaciones</h2>
                </div>
                <Clock3 className="panel__symbol" aria-hidden="true" />
              </div>
              {automation.data.runs.length === 0 ? (
                <EmptyState
                  title="Sin ejecuciones registradas"
                  description="Las fuentes sin autorización permanecen desconectadas."
                />
              ) : (
                <div className="run-list">
                  {automation.data.runs.slice(0, 30).map((run) => (
                    <div className="run-item" key={run.id}>
                      <div>
                        <strong>{run.provider}</strong>
                        <span>
                          {formatDateTime(run.startedAt)} · {run.triggerType}
                        </span>
                      </div>
                      <div>
                        <RunStatus run={run} />
                        <span>{run.recordsProcessed.toLocaleString("es-UY")} registros</span>
                      </div>
                      {run.errorMessage && <p>{run.errorMessage}</p>}
                    </div>
                  ))}
                </div>
              )}
            </article>
            <article className="panel">
              <div className="panel__header">
                <div>
                  <p className="eyebrow">Atención operativa</p>
                  <h2>Alertas</h2>
                </div>
                <ShieldAlert className="panel__symbol" aria-hidden="true" />
              </div>
              {automation.data.alerts.filter((item) => item.status !== "resolved").length === 0 ? (
                <EmptyState
                  title="Sin alertas abiertas"
                  description="No se detectan fuentes desactualizadas, caídas ni anomalías de gasto."
                />
              ) : (
                <div className="alert-list">
                  {automation.data.alerts
                    .filter((item) => item.status !== "resolved")
                    .map((alert) => (
                      <div className={`alert-item alert-item--${alert.severity}`} key={alert.id}>
                        <AlertTriangle aria-hidden="true" />
                        <div>
                          <strong>{alert.title}</strong>
                          <p>{alert.message}</p>
                          <span>{formatDateTime(alert.updatedAt)}</span>
                        </div>
                        {canWrite && (
                          <div className="row-actions">
                            {alert.status === "open" && (
                              <button
                                className="icon-button"
                                aria-label="Marcar como leída"
                                onClick={() => updateAlert(alert, "read")}
                                type="button"
                              >
                                <CheckCircle2 aria-hidden="true" />
                              </button>
                            )}
                            <button
                              className="button button--ghost button--small"
                              onClick={() => updateAlert(alert, "resolved")}
                              type="button"
                            >
                              Resolver
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                </div>
              )}
            </article>
          </section>
        </>
      )}
    </div>
  );
}
