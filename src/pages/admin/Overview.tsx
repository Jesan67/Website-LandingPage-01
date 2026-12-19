import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { supabase } from "../../lib/supabase";
import { PageHeader, PageLoader, StatCard } from "../../components/ui";
import { dateTime, taka } from "../../lib/format";
import { STATE_LABEL, STATE_STYLE, loadSellers, sellerState, type Pay, type Seller } from "./shared";

export default function Overview() {
  const [stats, setStats] = useState<Record<string, number> | null>(null);
  const [daily, setDaily] = useState<{ day: string; signups: number; orders: number; income: number }[]>([]);
  const [sellers, setSellers] = useState<Seller[]>([]);
  const [pays, setPays] = useState<Pay[]>([]);
  useEffect(() => {
    (async () => {
      const [s, d, l, p] = await Promise.all([
        supabase.rpc("admin_stats"), supabase.rpc("admin_daily", { p_days: 30 }), loadSellers(),
        supabase.from("bill_payments").select("*").eq("status", "pending").order("created_at", { ascending: false }).limit(5),
      ]);
      setStats(s.data); setDaily((d.data as typeof daily) ?? []); setSellers(l); setPays((p.data as Pay[]) ?? []);
    })();
  }, []);
  if (!stats) return <PageLoader />;
  const counts = { paid: 0, trial: 0, expired: 0, suspended: 0 };
  sellers.forEach((s) => counts[sellerState(s).state]++);
  const name = (id: string) => { const s = sellers.find((x) => x.id === id); return s ? s.business_name || s.full_name || s.email : "Seller"; };

  return (
    <>
      <PageHeader title="Overview" text="How StoreForge Landing Pages is doing across all sellers." />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Your income" value={taka(stats.revenue)} sub="approved bKash payments" accent="#6b0f1e" />
        <StatCard label="Sellers" value={stats.sellers} sub={`${counts.paid} paid · ${counts.trial} on trial`} />
        <StatCard label="Not paid" value={counts.expired} sub={<Link to="/admin/sellers?filter=expired" className="underline">see who</Link>} accent="#ef4444" />
        <StatCard label="Payments to check" value={stats.pending_payments} sub={<Link to="/admin/payments" className="underline">review now</Link>} accent="#f59e0b" />
        <StatCard label="Published pages" value={stats.pages} />
        <StatCard label="Orders (all sellers)" value={stats.orders} />
        <StatCard label="Suspended" value={counts.suspended} />
        <StatCard label="Conversion to paid" value={stats.sellers ? Math.round((counts.paid / stats.sellers) * 100) + "%" : "—"} sub="paid ÷ all sellers" />
      </div>

      <div className="card mt-5 p-5">
        <p className="font-semibold">Last 30 days</p><p className="mb-3 text-xs text-mut">New sellers and orders per day</p>
        <div className="h-64"><ResponsiveContainer>
          <AreaChart data={daily.map((d) => ({ ...d, day: d.day.slice(8) }))} margin={{ left: -15, right: 8 }}>
            <CartesianGrid vertical={false} stroke="#ebe6e3" />
            <XAxis dataKey="day" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
            <YAxis allowDecimals={false} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
            <Tooltip />
            <Area type="monotone" dataKey="orders" name="Orders" stroke="#6b0f1e" fill="#6b0f1e22" strokeWidth={2} />
            <Area type="monotone" dataKey="signups" name="New sellers" stroke="#111010" fill="#11101011" strokeWidth={2} />
          </AreaChart>
        </ResponsiveContainer></div>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <div className="card p-5">
          <div className="mb-3 flex justify-between"><p className="font-semibold">Payments waiting</p><Link to="/admin/payments" className="text-xs font-semibold text-wine-700">All →</Link></div>
          {!pays.length ? <p className="py-8 text-center text-sm text-mut">Nothing to check. 🎉</p> : (
            <ul className="divide-y divide-line text-sm">{pays.map((p) => (
              <li key={p.id} className="flex justify-between py-2.5"><div><p className="font-medium">{name(p.seller_id)}</p><p className="text-xs text-mut">{p.trxid} · {dateTime(p.created_at)}</p></div><b>{taka(p.amount)}</b></li>))}</ul>)}
        </div>
        <div className="card p-5">
          <div className="mb-3 flex justify-between"><p className="font-semibold">Newest sellers</p><Link to="/admin/sellers" className="text-xs font-semibold text-wine-700">All →</Link></div>
          <ul className="divide-y divide-line text-sm">{sellers.slice(0, 6).map((s) => {
            const st = sellerState(s).state;
            return <li key={s.id}><Link to={`/admin/sellers/${s.id}`} className="flex items-center justify-between py-2.5 hover:text-wine-700">
              <div><p className="font-medium">{s.business_name || s.full_name}</p><p className="text-xs text-mut">{s.email}</p></div>
              <span className={"chip " + STATE_STYLE[st]}>{STATE_LABEL[st]}</span></Link></li>;
          })}</ul>
        </div>
      </div>
    </>
  );
}
