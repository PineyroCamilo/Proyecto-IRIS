import { Database, KeyRound, Languages, ShieldCheck, WalletCards } from "lucide-react";
import { useOutletContext } from "react-router-dom";
import { PageHeader } from "../components/Ui";
import type { AppOutletContext } from "../lib/session";

export function SettingsPage() {
  const { session } = useOutletContext<AppOutletContext>();
  return (
    <div className="page">
      <PageHeader
        description="Estado operativo de la instalación. Las credenciales nunca se muestran ni se almacenan en el cliente."
        eyebrow="System preferences"
        title="Configuración"
      />
      <section className="settings-grid">
        <article className="setting-card">
          <div className="setting-card__icon">
            <ShieldCheck aria-hidden="true" />
          </div>
          <div>
            <p className="eyebrow">Sesión</p>
            <h2>Acceso privado</h2>
            <p>
              Identidad actual: <strong>{session.email}</strong>
            </p>
            <dl>
              <div>
                <dt>Rol</dt>
                <dd>{session.role}</dd>
              </div>
              <div>
                <dt>Entorno</dt>
                <dd>{session.environment}</dd>
              </div>
            </dl>
          </div>
        </article>
        <article className="setting-card">
          <div className="setting-card__icon">
            <Database aria-hidden="true" />
          </div>
          <div>
            <p className="eyebrow">Persistencia</p>
            <h2>Cloudflare D1</h2>
            <p>
              La interfaz consulta la API y la base local. Producción requiere una base separada y
              migraciones explícitas.
            </p>
            <span className="setting-state">Configurado para local</span>
          </div>
        </article>
        <article className="setting-card">
          <div className="setting-card__icon">
            <WalletCards aria-hidden="true" />
          </div>
          <div>
            <p className="eyebrow">Finanzas</p>
            <h2>Monedas habilitadas</h2>
            <p>USD y UYU. No se convierten ni suman entre sí sin una tasa fechada.</p>
            <span className="setting-state">es-UY · America/Montevideo</span>
          </div>
        </article>
        <article className="setting-card">
          <div className="setting-card__icon">
            <KeyRound aria-hidden="true" />
          </div>
          <div>
            <p className="eyebrow">Producción</p>
            <h2>Cloudflare Access</h2>
            <p>
              El Worker valida firma, emisor, audiencia y vencimiento del JWT; después aplica el rol
              persistido en D1.
            </p>
            <span className="setting-state setting-state--pending">Requiere autorización</span>
          </div>
        </article>
        <article className="setting-card">
          <div className="setting-card__icon">
            <Languages aria-hidden="true" />
          </div>
          <div>
            <p className="eyebrow">Idioma</p>
            <h2>Español inicial</h2>
            <p>
              La estructura de textos está preparada para separar presentación y contratos; inglés
              queda en el backlog.
            </p>
            <span className="setting-state">es-UY</span>
          </div>
        </article>
      </section>
    </div>
  );
}
