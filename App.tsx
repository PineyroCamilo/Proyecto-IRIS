import { Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { ErrorState, LoadingState } from "./components/Ui";
import { useApiData } from "./lib/hooks";
import type { Session } from "./lib/types";
import { AnalyticsPage } from "./pages/AnalyticsPage";
import { AutomationPage } from "./pages/AutomationPage";
import { BrandsPage } from "./pages/BrandsPage";
import { DashboardPage } from "./pages/DashboardPage";
import { FinancePage } from "./pages/FinancePage";
import { InfrastructurePage } from "./pages/InfrastructurePage";
import { IntegrationsPage } from "./pages/IntegrationsPage";
import { ProductDetailPage } from "./pages/ProductDetailPage";
import { ProductsPage } from "./pages/ProductsPage";
import { RevenuePage } from "./pages/RevenuePage";
import { RoadmapPage } from "./pages/RoadmapPage";
import { SettingsPage } from "./pages/SettingsPage";
import { TimePage } from "./pages/TimePage";

export default function App() {
  const session = useApiData<Session>("/api/session");
  if (session.loading)
    return (
      <div className="auth-screen">
        <LoadingState label="Verificando acceso privado" />
      </div>
    );
  if (session.error || !session.data) {
    return (
      <div className="auth-screen">
        <ErrorState
          message={session.error ?? "No hay una sesión disponible."}
          retry={session.reload}
        />
      </div>
    );
  }

  return (
    <Routes>
      <Route element={<Layout session={session.data} />}>
        <Route element={<DashboardPage />} index />
        <Route element={<BrandsPage />} path="brands" />
        <Route element={<ProductsPage />} path="products" />
        <Route element={<ProductDetailPage />} path="products/:id" />
        <Route element={<AnalyticsPage />} path="analytics" />
        <Route element={<RevenuePage />} path="revenue" />
        <Route element={<TimePage />} path="time" />
        <Route element={<FinancePage />} path="finance" />
        <Route element={<RoadmapPage />} path="roadmap" />
        <Route element={<AutomationPage />} path="automation" />
        <Route element={<InfrastructurePage />} path="infrastructure" />
        <Route element={<IntegrationsPage />} path="integrations" />
        <Route element={<SettingsPage />} path="settings" />
        <Route element={<Navigate replace to="/" />} path="*" />
      </Route>
    </Routes>
  );
}
