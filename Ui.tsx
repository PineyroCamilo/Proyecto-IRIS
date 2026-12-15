import { AlertTriangle, LoaderCircle, X } from "lucide-react";
import type { ReactNode } from "react";
import { lifecycleLabels, priorityLabels, taskStatusLabels } from "../lib/format";
import type { Lifecycle, TaskPriority, TaskStatus } from "../lib/types";

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow: string;
  title: string;
  description: string;
  actions?: ReactNode;
}) {
  return (
    <header className="page-header">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </header>
  );
}

export function LoadingState({ label = "Cargando información" }: { label?: string }) {
  return (
    <div aria-live="polite" className="state-card">
      <LoaderCircle aria-hidden="true" className="spin" />
      <p>{label}</p>
    </div>
  );
}

export function ErrorState({ message, retry }: { message: string; retry?: () => void }) {
  return (
    <div className="state-card state-card--error" role="alert">
      <AlertTriangle aria-hidden="true" />
      <div>
        <strong>No pudimos cargar esta sección</strong>
        <p>{message}</p>
      </div>
      {retry && (
        <button className="button button--ghost" onClick={retry} type="button">
          Reintentar
        </button>
      )}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <div className="empty-state__dot" />
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  );
}

export function Modal({
  title,
  description,
  children,
  onClose,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  onClose: () => void;
}) {
  return (
    <div className="modal-backdrop">
      <section aria-labelledby="modal-title" aria-modal="true" className="modal" role="dialog">
        <div className="modal__header">
          <div>
            <p className="eyebrow">IRIS · Edición</p>
            <h2 id="modal-title">{title}</h2>
            {description && <p>{description}</p>}
          </div>
          <button aria-label="Cerrar" className="icon-button" onClick={onClose} type="button">
            <X aria-hidden="true" />
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}

export function LifecycleBadge({ value }: { value: Lifecycle }) {
  return <span className={`badge badge--${value}`}>{lifecycleLabels[value]}</span>;
}

export function TaskStatusBadge({ value }: { value: TaskStatus }) {
  return <span className={`badge badge--${value}`}>{taskStatusLabels[value]}</span>;
}

export function PriorityBadge({ value }: { value: TaskPriority }) {
  return <span className={`priority priority--${value}`}>{priorityLabels[value]}</span>;
}
