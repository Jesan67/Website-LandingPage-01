import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CheckCircle2, Circle } from "lucide-react";
import { me, supabase } from "../../lib/supabase";
import { planStatus, useAuth } from "../../lib/auth";
import type { Order } from "../../lib/types";
import { PageHeader, PageLoader, StatCard, StatusChip } from "../../components/ui";
import { dateTime, taka, ymd } from "../../lib/format";

export interface Report {
  by_status: Record<string, { count: number; amount: number }>; total_count: number; total_amount: number;
  daily: { day: string; count: number; amount: number }[]; by_page: { title: string; views: number; orders: number }[]; by_source: Record<string, number>;
}

export function DailyChart({ data, from, to }: { data: Report["daily"]; from: string; to: string }) {
  const map = Object.fromEntries(data.map((d) => [d.day, d]));
  const days: { day: string; amount: number; count: number }[] = [];
  for (let t = new Date(from + "T00:00:00Z"); t <= new Date(to + "T00:00:00Z") && days.length < 92; t = new Date(t.getTime() + 86400e3)) {
    const k = t.toISOString().slice(0, 10); days.push({ day: k.slice(8), amount: map[k]?.amount ?? 0, count: map[k]?.count ?? 0 });
  }
  return (
    <div className="h-64">
      <ResponsiveContainer>
        <BarChart data={days} margin={{ left: -10, right: 8 }}>
          <CartesianGrid vertical={false} stroke="#ebe6e3" />
          <XAxis dataKey="day" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
          <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
          <Tooltip formatter={(v) => [taka(Number(v)), "Sales"]} labelFormatter={(l) => `Day ${l}`} cursor={{ fill: "#fbe9ec" }} />
          <Bar dataKey="amount" fill="#6b0f1e" radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export default function Dashboard() {
  const { profile, settings } = useAuth();
  const [rep, setRep] = useState<Report | null>(null);
  const [today, setToday] = useState<Report | null>(null);
  const [latest, setLatest] = useState<Order[]>([]);
  const [setup, setSetup] = useState({ product: false, page: false, live: false, incomplete: 0 });
  const monthStart = ymd().slice(0, 8) + "01"; const t = ymd();

  useEffect(() => {
    (async () => {
      const [m, d, l, pr, pg, inc] = await Promise.all([
        supabase.rpc("seller_report", { p_from: monthStart, p_to: t }),
        supabase.rpc("seller_report", { p_from: t, p_to: t }),
        supabase.from("orders").select("*").eq("seller_id", me.id).order("created_at", { ascending: false }).limit(6),
        supabase.from("products").select("id", { count: "exact", head: true }).eq("seller_id", me.id),
        supabase.from("pages").select("published").eq("seller_id", me.id),
        supabase.from("incomplete_orders").select("id", { count: "exact", head: true }).eq("seller_id", me.id).eq("status", "open"),
      ]);
      setRep(m.data as Report); setToday(d.data as Report); setLatest((l.data as Order[]) ?? []);
      setSetup({ product: (pr.count ?? 0) > 0, page: (pg.data ?? []).length > 0, live: (pg.data ?? []).some((x: { published: boolean }) => x.published), incomplete: inc.count ?? 0 });
    })();
  }, [monthStart, t]);

  if (!rep || !today) return <PageLoader />;
  const plan = planStatus(profile);
  const s = (k: string) => rep.by_status[k]?.count ?? 0;
  const delivered = rep.by_status.delivered?.amount ?? 0;
  const steps = [
    { done: setup.product, label: "Add your product", to: "/app/products" },
    { done: setup.page, label: "Create a page from a template", to: "/app/pages" },
    { done: setup.live, label: "Publish it and share the link", to: "/app/pages" },
    { done: !!settings?.pixel_id, label: "Connect your Facebook Pixel", to: "/app/settings" },
    { done: false, label: "Put the link on your Facebook page", to: "/app/facebook" },
  ];
  return (
    <>
      <PageHeader title={`Hi ${profile?.full_name?.split(" ")[0] || "there"} 👋`} text={plan.onTrial ? `You're on the free trial — ${plan.daysLeft} day${plan.daysLeft === 1 ? "" : "s"} left.` : "Here's how your pages are doing."}
        actions={<Link to="/app/orders" className="btn-primary">View orders</Link>} />
      {steps.slice(0, 4).some((x) => !x.done) && (
        <div className="card mb-5 p-5">
          <p className="font-semibold">Get your first order in 5 steps</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
            {steps.map((x) => (
              <Link key={x.label} to={x.to} className={"flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-sm transition " + (x.done ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-line hover:border-wine-600")}>
                {x.done ? <CheckCircle2 className="h-5 w-5 flex-none" /> : <Circle className="h-5 w-5 flex-none text-ink/30" />}{x.label}</Link>))}
          </div>
        </div>
      )}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Today" value={taka(today.total_amount)} sub={`${today.total_count} order${today.total_count === 1 ? "" : "s"}`} accent="#8a1a35" />
        <StatCard label="This month" value={taka(rep.total_amount)} sub={`${rep.total_count} orders`} accent="#e8c27a" />
        <StatCard label="Waiting for you" value={s("pending")} sub={<Link to="/app/orders" className="underline">pending orders</Link>} accent="#f59e0b" />
        <StatCard label="Unfinished checkouts" value={setup.incomplete} sub={<Link to="/app/incomplete" className="underline">call them back</Link>} accent="#6366f1" />
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-[1.6fr_1fr]">
        <div className="card p-5">
          <div className="mb-3 flex items-end justify-between"><div><p className="font-semibold">Sales this month</p><p className="text-xs text-ink/55">Order value per day (all statuses)</p></div>
            <p className="text-right text-xs text-ink/55">Delivered<br /><b className="text-sm text-emerald-700">{taka(delivered)}</b></p></div>
          <DailyChart data={rep.daily} from={monthStart} to={t} />
          <div className="mt-3 grid grid-cols-4 gap-2 text-center text-xs">
            {["confirmed", "shipped", "delivered", "cancelled"].map((k) => <div key={k} className="rounded-xl bg-cream py-2"><b className="block text-base">{s(k)}</b><span className="capitalize text-ink/55">{k}</span></div>)}
          </div>
        </div>
        <div className="card p-5">
          <div className="mb-3 flex items-center justify-between"><p className="font-semibold">Latest orders</p><Link to="/app/orders" className="text-xs font-semibold text-wine-600">All →</Link></div>
          {!latest.length ? <p className="py-10 text-center text-sm text-ink/55">No orders yet. Share your page link to get the first one!</p> : (
            <ul className="divide-y divide-line">
              {latest.map((o) => (
                <li key={o.id} className="flex items-center justify-between gap-2 py-2.5 text-sm">
                  <div className="min-w-0"><p className="truncate font-medium">{o.customer_name}</p><p className="text-xs text-ink/50">#{o.order_no} · {dateTime(o.created_at)}</p></div>
                  <div className="text-right"><p className="font-semibold">{taka(o.total)}</p><StatusChip status={o.status} /></div>
                </li>))}
            </ul>
          )}
        </div>
      </div>
    </>
  );
}
