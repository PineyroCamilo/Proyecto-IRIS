import {
  BadgeDollarSign,
  BarChart3,
  Boxes,
  ChevronLeft,
  CircleDollarSign,
  CloudCog,
  LayoutDashboard,
  Menu,
  Map as RoadmapIcon,
  Settings,
  Shapes,
  Timer,
  Workflow,
  X,
} from "lucide-react";
import { useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import type { Session } from "../lib/types";
import { IrisWordmark } from "./Branding";

const navItems = [
  { to: "/", label: "Inicio", icon: LayoutDashboard },
  { to: "/brands", label: "Marcas", icon: Shapes },
  { to: "/products", label: "Productos", icon: Boxes },
  { to: "/analytics", label: "Analytics", icon: BarChart3 },
  { to: "/revenue", label: "Ingresos", icon: CircleDollarSign },
  { to: "/time", label: "Tiempo y rentabilidad", icon: Timer },
  { to: "/finance", label: "Finanzas", icon: BadgeDollarSign },
  { to: "/roadmap", label: "Roadmap", icon: RoadmapIcon },
  { to: "/automation", label: "Automatización", icon: Workflow },
  { to: "/infrastructure", label: "Infraestructura", icon: CloudCog },
  { to: "/settings", label: "Configuración", icon: Settings },
];

export function Layout({ session }: { session: Session }) {
  const [open, setOpen] = useState(false);
  const canWrite = session.role === "owner" || session.role === "admin";
  return (
    <div className="app-shell">
      <button
        aria-label="Abrir navegación"
        className="mobile-menu"
        onClick={() => setOpen(true)}
        type="button"
      >
        <Menu aria-hidden="true" />
      </button>
      {open && (
        <button
          aria-label="Cerrar navegación"
          className="sidebar-scrim"
          onClick={() => setOpen(false)}
          type="button"
        />
      )}
      <aside className={`sidebar${open ? " sidebar--open" : ""}`}>
        <div className="sidebar__brand">
          <IrisWordmark />
          <button
            aria-label="Cerrar navegación"
            className="sidebar__close"
            onClick={() => setOpen(false)}
            type="button"
          >
            <X aria-hidden="true" />
          </button>
        </div>
        <p className="sidebar__motto">Good things for everyday life.</p>
        <nav aria-label="Navegación principal" className="sidebar__nav">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              className={({ isActive }) => `nav-item${isActive ? " nav-item--active" : ""}`}
              end={to === "/"}
              key={to}
              onClick={() => setOpen(false)}
              to={to}
            >
              <Icon aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar__footer">
          <div className="avatar">{session.email.slice(0, 2).toUpperCase()}</div>
          <div>
            <strong>{session.displayName}</strong>
            <span>
              {session.role} · {session.environment}
            </span>
          </div>
          <ChevronLeft aria-hidden="true" />
        </div>
      </aside>
      <main className="main-content">
        <Outlet context={{ session, canWrite }} />
      </main>
    </div>
  );
}
