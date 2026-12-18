import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./lib/auth";
import { PageLoader } from "./components/ui";

// Split into chunks: customers opening /p/... only download the page renderer, not the dashboard.
const PublicPage = lazy(() => import("./pages/public/PublicPage"));
const DashboardLayout = lazy(() => import("./layouts/DashboardLayout"));
const Auth = { Login: lazy(() => import("./pages/auth/AuthPages").then((m) => ({ default: m.Login }))),
  Signup: lazy(() => import("./pages/auth/AuthPages").then((m) => ({ default: m.Signup }))),
  Forgot: lazy(() => import("./pages/auth/AuthPages").then((m) => ({ default: m.Forgot }))),
  Reset: lazy(() => import("./pages/auth/AuthPages").then((m) => ({ default: m.Reset }))) };
const Dashboard = lazy(() => import("./pages/dash/Dashboard"));
const Orders = lazy(() => import("./pages/dash/Orders"));
const Incomplete = lazy(() => import("./pages/dash/Incomplete"));
const Reports = lazy(() => import("./pages/dash/Reports"));
const Pages = lazy(() => import("./pages/dash/Pages"));
const Editor = lazy(() => import("./pages/dash/Editor"));
const Products = lazy(() => import("./pages/dash/Products"));
const Images = lazy(() => import("./pages/dash/Images"));
const Settings = lazy(() => import("./pages/dash/Settings"));
const Billing = lazy(() => import("./pages/dash/Billing"));
const Admin = lazy(() => import("./pages/admin/Admin"));

export default function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/p/:slug" element={<PublicPage />} />
          <Route path="/app/*" element={<AuthProvider><AppRoutes /></AuthProvider>} />
          <Route path="/app.html" element={<Navigate to="/app" replace />} />
          <Route path="*" element={<Navigate to="/app" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

function AppRoutes() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route path="login" element={<Auth.Login />} />
        <Route path="signup" element={<Auth.Signup />} />
        <Route path="forgot" element={<Auth.Forgot />} />
        <Route path="reset" element={<Auth.Reset />} />
        <Route element={<DashboardLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="orders" element={<Orders />} />
          <Route path="incomplete" element={<Incomplete />} />
          <Route path="reports" element={<Reports />} />
          <Route path="pages" element={<Pages />} />
          <Route path="pages/:id" element={<Editor />} />
          <Route path="products" element={<Products />} />
          <Route path="images" element={<Images />} />
          <Route path="settings" element={<Settings />} />
          <Route path="billing" element={<Billing />} />
          <Route path="admin" element={<Admin />} />
        </Route>
        <Route path="*" element={<Navigate to="/app" replace />} />
      </Routes>
    </Suspense>
  );
}
