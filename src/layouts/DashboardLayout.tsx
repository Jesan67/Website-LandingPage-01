import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { Link, NavLink, Navigate, Outlet, useLocation } from "react-router-dom";
import {
  BarChart3, CreditCard, FileStack, Share2, Image as ImageIcon, LayoutDashboard, LifeBuoy, LogOut, Menu, Package, Settings, ShieldCheck, ShoppingBag, TimerReset, X,
} from "lucide-react";
import { planStatus, useAuth } from "../lib/auth";
import { Logo, PageLoader } from "../components/ui";
import { NotificationBell } from "../components/NotificationBell";

const NAV = [
  { to: "/app", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/app/orders", label: "Orders", icon: ShoppingBag },
  { to: "/app/incomplete", label: "Incomplete orders", icon: TimerReset },
  { to: "/app/reports", label: "Reports", icon: BarChart3 },
  { to: "/app/pages", label: "Landing pages", icon: FileStack },
  { to: "/app/products", label: "Products", icon: Package },
  { to: "/app/images", label: "Images", icon: ImageIcon },
  { to: "/app/facebook", label: "Use on Facebook", icon: Share2 },
  { to: "/app/settings", label: "Settings", icon: Settings },
  { to: "/app/billing", label: "Billing", icon: CreditCard },
  { to: "/app/help", label: "Help Center", icon: LifeBuoy },
];

export default function DashboardLayout() {
  const { session, profile, loading, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const [answered, setAnswered] = useState(0);
  const [news, setNews] = useState<{ id: string; title: string; body: string | null; kind: string }[]>([]);
  const [hidden, setHidden] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem("sf_hidden_ann") || "[]"); } catch { return []; } });
  const loc = useLocation();
  useEffect(() => {
    if (session) supabase.from("support_tickets").select("id", { count: "exact", head: true }).eq("seller_id", session.user.id).eq("status", "answered").then(({ count }) => setAnswered(count ?? 0));
  }, [session, loc.pathname]);
  useEffect(() => {
    if (session) supabase.from("announcements").select("id,title,body,kind").eq("active", true).order("created_at", { ascending: false }).limit(3).then(({ data }) => setNews(data ?? []));
  }, [session]);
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
            {to === "/app/help" && answered > 0 && <span className="ml-auto rounded-full bg-emerald-500 px-2 py-0.5 text-[11px] font-bold text-white" title="New replies">{answered}</span>}
          </NavLink>
        ))}
        {profile?.is_admin && (
          <Link to="/admin" onClick={() => setOpen(false)} className="mt-3 flex items-center gap-3 rounded-full bg-ink px-4 py-2.5 text-[15px] font-semibold text-white transition hover:bg-black">
            <ShieldCheck className="h-[18px] w-[18px]" />Admin panel
          </Link>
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
          <div className="flex items-center gap-1.5">
          <NotificationBell userId={session.user.id} audience="seller" />
          <Link to="/app/billing" className={"chip px-3 py-1.5 text-xs " + (plan.active ? (plan.onTrial ? "bg-tile text-wine-700" : "bg-emerald-100 text-emerald-800") : "bg-red-100 text-red-700")}>
            {plan.active ? `${plan.label} · ${plan.daysLeft} day${plan.daysLeft === 1 ? "" : "s"} left` : plan.label + " · Pay to go live"}
          </Link>
          </div>
        </header>
        {!plan.active && (
          <div className="border-b border-red-200 bg-red-50 px-4 py-2.5 text-center text-sm text-red-800 lg:px-8">
            Your pages are offline because your plan has {profile?.suspended ? "been suspended" : "ended"}. <Link to="/app/billing" className="font-semibold underline">Pay with bKash</Link> to bring them back.
          </div>
        )}
        {!editor && news.filter((n) => !hidden.includes(n.id)).map((n) => (
          <div key={n.id} className={"mx-4 mt-4 flex items-start justify-between gap-3 rounded-2xl border px-4 py-3 text-sm lg:mx-8 " + (n.kind === "warning" ? "border-amber-200 bg-amber-50 text-amber-900" : n.kind === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-wine-100 bg-tile text-wine-800")}>
            <div><b>{n.title}</b>{n.body && <p className="mt-0.5 whitespace-pre-line font-bn">{n.body}</p>}</div>
            <button className="text-xs underline opacity-70" onClick={() => { const h = [...hidden, n.id]; setHidden(h); try { localStorage.setItem("sf_hidden_ann", JSON.stringify(h)); } catch { /* ignore */ } }}>Hide</button>
          </div>))}
        <main className={editor ? "" : "mx-auto max-w-7xl px-4 py-6 lg:px-8"}><Outlet /></main>
      </div>
    </div>
  );
}
