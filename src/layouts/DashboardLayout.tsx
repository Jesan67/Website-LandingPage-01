import { useState } from "react";
import { Link, NavLink, Navigate, Outlet, useLocation } from "react-router-dom";
import {
  BarChart3, CreditCard, FileStack, Image as ImageIcon, LayoutDashboard, LogOut, Menu, Package, Settings, ShieldCheck, ShoppingBag, TimerReset, X,
} from "lucide-react";
import { planStatus, useAuth } from "../lib/auth";
import { Logo, PageLoader } from "../components/ui";

const NAV = [
  { to: "/app", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/app/orders", label: "Orders", icon: ShoppingBag },
  { to: "/app/incomplete", label: "Incomplete orders", icon: TimerReset },
  { to: "/app/reports", label: "Reports", icon: BarChart3 },
  { to: "/app/pages", label: "Landing pages", icon: FileStack },
  { to: "/app/products", label: "Products", icon: Package },
  { to: "/app/images", label: "Images", icon: ImageIcon },
  { to: "/app/settings", label: "Settings", icon: Settings },
  { to: "/app/billing", label: "Billing", icon: CreditCard },
];

export default function DashboardLayout() {
  const { session, profile, loading, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  if (loading) return <PageLoader />;
  if (!session) return <Navigate to="/app/login" replace state={{ from: loc.pathname }} />;
  const plan = planStatus(profile);
  const editor = /^\/app\/pages\/[^/]+$/.test(loc.pathname);

  const sidebar = (
    <aside className="flex h-full w-[264px] flex-col border-r border-line bg-white text-ink">
      <div className="flex items-center justify-between px-5 py-5">
        <Link to="/app" onClick={() => setOpen(false)}><Logo /></Link>
        <button className="rounded-lg p-1 lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu"><X className="h-5 w-5" /></button>
      </div>
      <p className="px-7 pb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-mut">Seller dashboard</p>
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 scrollbar-thin">
        {NAV.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} onClick={() => setOpen(false)}
            className={({ isActive }) => "flex items-center gap-3 rounded-full px-4 py-2.5 text-[15px] font-medium transition " +
              (isActive ? "bg-wine-700 text-white shadow-wine" : "text-ink hover:bg-tile")}>
            <Icon className="h-[18px] w-[18px]" />{label}
          </NavLink>
        ))}
        {profile?.is_admin && (
          <NavLink to="/app/admin" onClick={() => setOpen(false)}
            className={({ isActive }) => "mt-3 flex items-center gap-3 rounded-full px-4 py-2.5 text-[15px] font-semibold transition " +
              (isActive ? "bg-ink text-white" : "text-wine-700 hover:bg-tile")}>
            <ShieldCheck className="h-[18px] w-[18px]" />Super admin
          </NavLink>
        )}
      </nav>
      <div className="mx-3 mb-3 border-t border-line pt-3">
        <p className="truncate px-4 text-sm font-semibold">{profile?.business_name || profile?.full_name || session.user.email}</p>
        <p className="truncate px-4 pb-1 text-xs text-mut">{session.user.email}</p>
        <button onClick={signOut} className="flex w-full items-center gap-3 rounded-full px-4 py-2.5 text-[15px] font-medium text-ink transition hover:bg-tile">
          <LogOut className="h-[18px] w-[18px]" /> Log out
        </button>
      </div>
    </aside>
  );

  return (
    <div className="flex min-h-screen">
      <div className="sticky top-0 hidden h-screen lg:block">{sidebar}</div>
      {open && <div className="fixed inset-0 z-40 flex lg:hidden"><div className="h-full">{sidebar}</div><div className="flex-1 bg-black/40" onClick={() => setOpen(false)} /></div>}
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-line bg-white/90 px-4 backdrop-blur lg:px-8">
          <button className="rounded-lg p-2 lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu className="h-5 w-5" /></button>
          <div className="hidden text-sm text-ink/55 lg:block">
            {new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Dhaka" })}
          </div>
          <Link to="/app/billing" className={"chip px-3 py-1.5 text-xs " + (plan.active ? (plan.onTrial ? "bg-tile text-wine-700" : "bg-emerald-100 text-emerald-800") : "bg-red-100 text-red-700")}>
            {plan.active ? `${plan.label} · ${plan.daysLeft} day${plan.daysLeft === 1 ? "" : "s"} left` : plan.label + " · Pay to go live"}
          </Link>
        </header>
        {!plan.active && (
          <div className="border-b border-red-200 bg-red-50 px-4 py-2.5 text-center text-sm text-red-800 lg:px-8">
            Your pages are offline because your plan has {profile?.suspended ? "been suspended" : "ended"}. <Link to="/app/billing" className="font-semibold underline">Pay with bKash</Link> to bring them back.
          </div>
        )}
        <main className={editor ? "" : "mx-auto max-w-7xl px-4 py-6 lg:px-8"}><Outlet /></main>
      </div>
    </div>
  );
}
