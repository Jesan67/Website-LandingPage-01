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
const Help = lazy(() => import("./pages/dash/Help"));
const FacebookGuide = lazy(() => import("./pages/dash/FacebookGuide"));
const AdminLayout = lazy(() => import("./layouts/AdminLayout"));
const AdminOverview = lazy(() => import("./pages/admin/Overview"));
const AdminSellers = lazy(() => import("./pages/admin/Sellers"));
const AdminSellerDetail = lazy(() => import("./pages/admin/SellerDetail"));
const AdminPayments = lazy(() => import("./pages/admin/Payments"));
const AdminPages = lazy(() => import("./pages/admin/AdminPages"));
const AdminOrders = lazy(() => import("./pages/admin/AdminOrders"));
const AdminAnnouncements = lazy(() => import("./pages/admin/Announcements"));
const AdminSettings = lazy(() => import("./pages/admin/PlatformSettings"));
const AdminSupport = lazy(() => import("./pages/admin/Support"));

export default function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/p/:slug" element={<PublicPage />} />
          <Route path="/app/*" element={<AuthProvider><AppRoutes /></AuthProvider>} />
          <Route path="/admin/*" element={<AuthProvider><AdminRoutes /></AuthProvider>} />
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
          <Route path="help" element={<Help />} />
          <Route path="facebook" element={<FacebookGuide />} />
          <Route path="admin" element={<Navigate to="/admin" replace />} />
        </Route>
        <Route path="*" element={<Navigate to="/app" replace />} />
      </Routes>
    </Suspense>
  );
}

function AdminRoutes() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route element={<AdminLayout />}>
          <Route index element={<AdminOverview />} />
          <Route path="sellers" element={<AdminSellers />} />
          <Route path="sellers/:id" element={<AdminSellerDetail />} />
          <Route path="payments" element={<AdminPayments />} />
          <Route path="pages" element={<AdminPages />} />
          <Route path="orders" element={<AdminOrders />} />
          <Route path="announcements" element={<AdminAnnouncements />} />
          <Route path="settings" element={<AdminSettings />} />
          <Route path="support" element={<AdminSupport />} />
        </Route>
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </Suspense>
  );
}
