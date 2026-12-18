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
    <aside className="flex h-full w-64 flex-col bg-gradient-to-b from-wine-950 via-wine-900 to-wine-800 text-white">
      <div className="flex items-center justify-between px-5 py-5">
        <Link to="/app" onClick={() => setOpen(false)}><Logo light /></Link>
        <button className="rounded-lg p-1 lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu"><X className="h-5 w-5" /></button>
      </div>
      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 scrollbar-thin">
        {NAV.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} onClick={() => setOpen(false)}
            className={({ isActive }) => "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition " +
              (isActive ? "bg-white/12 text-white shadow-inner ring-1 ring-white/15" : "text-white/70 hover:bg-white/5 hover:text-white")}>
            <Icon className="h-[18px] w-[18px]" />{label}
          </NavLink>
        ))}
        {profile?.is_admin && (
          <NavLink to="/app/admin" onClick={() => setOpen(false)}
            className={({ isActive }) => "mt-3 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition " +
              (isActive ? "bg-gold text-wine-900" : "text-gold-soft hover:bg-white/5")}>
            <ShieldCheck className="h-[18px] w-[18px]" />Super admin
          </NavLink>
        )}
      </nav>
      <div className="m-3 rounded-2xl bg-white/5 p-3 ring-1 ring-white/10">
        <p className="truncate text-sm font-semibold">{profile?.business_name || profile?.full_name || session.user.email}</p>
        <p className="truncate text-xs text-white/55">{session.user.email}</p>
        <button onClick={signOut} className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-xl bg-white/10 py-2 text-xs font-semibold hover:bg-white/15">
          <LogOut className="h-3.5 w-3.5" /> Log out
        </button>
      </div>
    </aside>
  );

  return (
    <div className="flex min-h-screen">
      <div className="sticky top-0 hidden h-screen lg:block">{sidebar}</div>
      {open && <div className="fixed inset-0 z-40 flex lg:hidden"><div className="h-full">{sidebar}</div><div className="flex-1 bg-black/40" onClick={() => setOpen(false)} /></div>}
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-line bg-cream/90 px-4 backdrop-blur lg:px-8">
          <button className="rounded-lg p-2 lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu className="h-5 w-5" /></button>
          <div className="hidden text-sm text-ink/55 lg:block">
            {new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Dhaka" })}
          </div>
          <Link to="/app/billing" className={"chip px-3 py-1.5 text-xs " + (plan.active ? (plan.onTrial ? "bg-gold-soft text-wine-900" : "bg-emerald-100 text-emerald-800") : "bg-red-100 text-red-700")}>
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
