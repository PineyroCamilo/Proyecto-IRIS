import { Archive, CalendarClock, Clock3, Plus } from "lucide-react";
import { type FormEvent, useState } from "react";
import { useOutletContext } from "react-router-dom";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  Modal,
  PageHeader,
  PriorityBadge,
} from "../components/Ui";
import { apiSend } from "../lib/api";
import { formatDate, taskStatusLabels } from "../lib/format";
import { useApiData } from "../lib/hooks";
import type { AppOutletContext } from "../lib/session";
import type { Product, RoadmapTask, TaskStatus } from "../lib/types";

const columns: TaskStatus[] = ["backlog", "planned", "in_progress", "done"];

function TaskForm({
  products,
  onClose,
  onSaved,
}: {
  products: Product[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const hours = String(data.get("estimatedHours") ?? "").trim();
    const payload = {
      productId: String(data.get("productId") ?? "") || null,
      title: String(data.get("title")),
      description: String(data.get("description") ?? ""),
      priority: String(data.get("priority")),
      status: String(data.get("status")),
      owner: String(data.get("owner") ?? "").trim() || null,
      dueDate: String(data.get("dueDate") ?? "") || null,
      estimatedHours: hours ? Number(hours) : null,
      acceptanceCriteria: String(data.get("acceptanceCriteria") ?? ""),
    };
    setSaving(true);
    setError(null);
    try {
      await apiSend<RoadmapTask>("/api/tasks", "POST", payload);
      onSaved();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No se pudo crear la tarea.");
    } finally {
      setSaving(false);
    }
  }
  return (
    <Modal onClose={onClose} title="Nueva tarea de roadmap">
      <form className="form-grid" onSubmit={submit}>
        <label className="field-span-2">
          <span>Título</span>
          <input maxLength={160} name="title" required />
        </label>
        <label>
          <span>Producto</span>
          <select name="productId">
            <option value="">Tarea general</option>
            {products.map((item) => (
              <option key={item.id} value={item.id}>
                {item.code} · {item.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Responsable</span>
          <input maxLength={120} name="owner" />
        </label>
        <label>
          <span>Prioridad</span>
          <select defaultValue="medium" name="priority">
            <option value="low">Baja</option>
            <option value="medium">Media</option>
            <option value="high">Alta</option>
            <option value="critical">Crítica</option>
          </select>
        </label>
        <label>
          <span>Estado</span>
          <select defaultValue="backlog" name="status">
            <option value="backlog">Backlog</option>
            <option value="planned">Planificada</option>
            <option value="in_progress">En curso</option>
            <option value="done">Terminada</option>
          </select>
        </label>
        <label>
          <span>Fecha objetivo</span>
          <input name="dueDate" type="date" />
        </label>
        <label>
          <span>Horas estimadas</span>
          <input min="0" name="estimatedHours" step="0.25" type="number" />
        </label>
        <label className="field-span-2">
          <span>Descripción</span>
          <textarea maxLength={2000} name="description" rows={3} />
        </label>
        <label className="field-span-2">
          <span>Criterios de aceptación</span>
          <textarea maxLength={2000} name="acceptanceCriteria" rows={3} />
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
            {saving ? "Creando…" : "Crear tarea"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function RoadmapPage() {
  const { canWrite } = useOutletContext<AppOutletContext>();
  const tasks = useApiData<RoadmapTask[]>("/api/tasks");
  const products = useApiData<Product[]>("/api/products");
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const taskItems = tasks.data ?? [];

  async function setStatus(task: RoadmapTask, status: TaskStatus) {
    setError(null);
    try {
      await apiSend<RoadmapTask>(`/api/tasks/${task.id}`, "PUT", { status });
      tasks.reload();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No se pudo actualizar la tarea.");
    }
  }
  async function archive(task: RoadmapTask) {
    if (!window.confirm(`¿Archivar la tarea “${task.title}”?`)) return;
    try {
      await apiSend<{ ok: true }>(`/api/tasks/${task.id}`, "DELETE");
      tasks.reload();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No se pudo archivar la tarea.");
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
              <Plus aria-hidden="true" /> Nueva tarea
            </button>
          )
        }
        description="Prioridades persistentes vinculadas al portafolio y a criterios verificables."
        eyebrow="Delivery planning"
        title="Roadmap"
      />
      {tasks.loading && <LoadingState label="Cargando roadmap" />}
      {tasks.error && <ErrorState message={tasks.error} retry={tasks.reload} />}
      {error && (
        <div className="inline-alert" role="alert">
          {error}
        </div>
      )}
      {tasks.data?.length === 0 && (
        <EmptyState
          action={
            canWrite && (
              <button
                className="button button--primary"
                onClick={() => setShowForm(true)}
                type="button"
              >
                Crear la primera
              </button>
            )
          }
          description="Registra tareas con responsable, prioridad y criterio de aceptación."
          title="El roadmap está vacío"
        />
      )}
      {taskItems.length > 0 && (
        <section className="roadmap-board">
          {columns.map((status) => (
            <div className="roadmap-column" key={status}>
              <div className="roadmap-column__head">
                <h2>{taskStatusLabels[status]}</h2>
                <span>{taskItems.filter((task) => task.status === status).length}</span>
              </div>
              <div className="roadmap-column__body">
                {taskItems
                  .filter((task) => task.status === status)
                  .map((task) => (
                    <article className="task-card" key={task.id}>
                      <div className="task-card__top">
                        <PriorityBadge value={task.priority} />
                        {canWrite && (
                          <button
                            aria-label="Archivar tarea"
                            className="icon-button icon-button--danger"
                            onClick={() => archive(task)}
                            type="button"
                          >
                            <Archive aria-hidden="true" />
                          </button>
                        )}
                      </div>
                      <h3>{task.title}</h3>
                      {task.description && <p>{task.description}</p>}
                      <div className="task-card__product">
                        {task.productCode
                          ? `${task.productCode} · ${task.productName}`
                          : "IRIS · tarea general"}
                      </div>
                      <dl>
                        <div>
                          <dt>
                            <CalendarClock aria-hidden="true" /> Fecha
                          </dt>
                          <dd>{formatDate(task.dueDate)}</dd>
                        </div>
                        <div>
                          <dt>
                            <Clock3 aria-hidden="true" /> Estimación
                          </dt>
                          <dd>
                            {task.estimatedHours === null
                              ? "Sin estimar"
                              : `${task.estimatedHours} h`}
                          </dd>
                        </div>
                      </dl>
                      {canWrite && (
                        <label className="task-status-select">
                          <span>Mover a</span>
                          <select
                            aria-label={`Cambiar estado de ${task.title}`}
                            onChange={(event) => setStatus(task, event.target.value as TaskStatus)}
                            value={task.status}
                          >
                            {columns.map((value) => (
                              <option key={value} value={value}>
                                {taskStatusLabels[value]}
                              </option>
                            ))}
                          </select>
                        </label>
                      )}
                    </article>
                  ))}
              </div>
            </div>
          ))}
        </section>
      )}
      {showForm && products.data && (
        <TaskForm
          onClose={() => setShowForm(false)}
          onSaved={() => {
            setShowForm(false);
            tasks.reload();
          }}
          products={products.data}
        />
      )}
    </div>
  );
}
