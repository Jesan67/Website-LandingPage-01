import { useEffect, useState } from "react";
import { Link, NavLink, Navigate, Outlet, useLocation } from "react-router-dom";
import { ArrowLeftRight, CreditCard, FileStack, LayoutDashboard, LifeBuoy, LogOut, Megaphone, Menu, Settings, ShoppingBag, Users, X } from "lucide-react";
import { useAuth } from "../lib/auth";
import { supabase } from "../lib/supabase";
import { Logo, PageLoader } from "../components/ui";
import { NotificationBell } from "../components/NotificationBell";

const NAV = [
  { to: "/admin", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/admin/sellers", label: "Sellers", icon: Users },
  { to: "/admin/payments", label: "Payments", icon: CreditCard },
  { to: "/admin/pages", label: "Landing pages", icon: FileStack },
  { to: "/admin/orders", label: "All orders", icon: ShoppingBag },
  { to: "/admin/support", label: "Help messages", icon: LifeBuoy },
  { to: "/admin/announcements", label: "Announcements", icon: Megaphone },
  { to: "/admin/settings", label: "Platform settings", icon: Settings },
];

export default function AdminLayout() {
  const { session, profile, loading, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(0);
  const [tickets, setTickets] = useState(0);
  const loc = useLocation();
  useEffect(() => {
    if (profile?.is_admin) supabase.from("bill_payments").select("id", { count: "exact", head: true }).eq("status", "pending").then(({ count }) => setPending(count ?? 0));
    if (profile?.is_admin) supabase.from("support_tickets").select("id", { count: "exact", head: true }).eq("status", "open").then(({ count }) => setTickets(count ?? 0));
  }, [profile, loc.pathname]);
  if (loading || (session && !profile)) return <PageLoader />;
  if (!session) return <Navigate to="/app/login" replace state={{ from: loc.pathname }} />;
  if (!profile?.is_admin) return <Navigate to="/app" replace />;

  const item = "flex items-center gap-3 rounded-full px-4 py-2.5 text-[15px] font-medium transition ";
  const sidebar = (
    <aside className="flex h-full w-[264px] flex-col border-r border-line bg-white p-3 text-ink">
      <div className="flex items-center justify-between px-2 py-2">
        <Link to="/admin" onClick={() => setOpen(false)}><Logo /></Link>
        <button className="rounded-lg p-1 lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu"><X className="h-5 w-5" /></button>
      </div>
      <p className="px-4 pb-2 pt-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-mut">Super Admin</p>
      <nav className="flex-1 space-y-1 overflow-y-auto scrollbar-thin">
        {NAV.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} onClick={() => setOpen(false)}
            className={({ isActive }) => item + (isActive ? "bg-wine-700 text-white shadow-wine" : "text-ink hover:bg-tile")}>
            <Icon className="h-[18px] w-[18px]" />{label}
            {to === "/admin/payments" && pending > 0 && <span className="ml-auto rounded-full bg-amber-400 px-2 py-0.5 text-[11px] font-bold text-ink">{pending}</span>}
            {to === "/admin/support" && tickets > 0 && <span className="ml-auto rounded-full bg-amber-400 px-2 py-0.5 text-[11px] font-bold text-ink">{tickets}</span>}
          </NavLink>
        ))}
      </nav>
      <div className="border-t border-line pt-3">
        <p className="truncate px-4 pb-2 text-xs text-mut">{session.user.email}</p>
        <Link to="/app" className={item + "text-ink hover:bg-tile"}><ArrowLeftRight className="h-[18px] w-[18px]" />Go to my dashboard</Link>
        <button onClick={signOut} className={item + "w-full text-ink hover:bg-tile"}><LogOut className="h-[18px] w-[18px]" />Log out</button>
      </div>
    </aside>
  );
  return (
    <div className="flex min-h-screen bg-cream">
      <div className="sticky top-0 hidden h-screen lg:block">{sidebar}</div>
      {open && <div className="fixed inset-0 z-40 flex lg:hidden"><div className="h-full">{sidebar}</div><div className="flex-1 bg-black/40" onClick={() => setOpen(false)} /></div>}
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-line bg-white/90 px-4 backdrop-blur lg:px-8">
          <button className="rounded-lg p-2 lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu className="h-5 w-5" /></button>
          <span className="chip bg-ink px-3 py-1.5 text-xs text-white">Super Admin</span>
          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-mut sm:block">{new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Dhaka" })}</span>
            <NotificationBell userId={session.user.id} audience="admin" />
          </div>
        </header>
        <main className="mx-auto max-w-7xl px-4 py-6 lg:px-8"><Outlet /></main>
      </div>
    </div>
  );
}
