import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ExternalLink, MessageCircle, Phone } from "lucide-react";
import { friendlyError, supabase } from "../../lib/supabase";
import type { Order, Page } from "../../lib/types";
import { Alert, Field, PageLoader, StatCard, StatusChip, Toggle } from "../../components/ui";
import { dateOnly, dateTime, taka } from "../../lib/format";
import { STATE_LABEL, STATE_STYLE, loadSellers, sellerState, type Pay, type Seller } from "./shared";

export default function SellerDetail() {
  const { id } = useParams();
  const [s, setS] = useState<Seller | null>(null);
  const [pages, setPages] = useState<Page[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [pays, setPays] = useState<Pay[]>([]);
  const [until, setUntil] = useState(""); const [susp, setSusp] = useState(false);
  const [msg, setMsg] = useState(""); const [err, setErr] = useState("");

  const load = async () => {
    const [all, pg, o, p] = await Promise.all([
      loadSellers(),
      supabase.from("pages").select("*").eq("seller_id", id!).order("created_at", { ascending: false }),
      supabase.from("orders").select("*").eq("seller_id", id!).order("created_at", { ascending: false }).limit(20),
      supabase.from("bill_payments").select("*").eq("seller_id", id!).order("created_at", { ascending: false }),
    ]);
    const me = all.find((x) => x.id === id) ?? null;
    setS(me); setPages((pg.data as Page[]) ?? []); setOrders((o.data as Order[]) ?? []); setPays((p.data as Pay[]) ?? []);
    if (me) { setUntil((me.paid_until ?? sellerState(me).end.toISOString()).slice(0, 10)); setSusp(me.suspended); }
  };
  useEffect(() => { load(); }, [id]); // eslint-disable-line
  if (!s) return <PageLoader />;
  const st = sellerState(s);
  const paidTotal = pays.filter((p) => p.status === "approved").reduce((a, b) => a + b.amount, 0);
  const sales = orders.reduce((a, b) => a + b.total, 0);

  const addMonths = (m: number) => { const base = new Date(Math.max(Date.now(), st.end.getTime())); base.setMonth(base.getMonth() + m); setUntil(base.toISOString().slice(0, 10)); };
  const save = async () => {
    setMsg(""); setErr("");
    const { error } = await supabase.rpc("admin_update_seller", { p_id: s.id, p_paid_until: until ? until + "T23:59:59+06:00" : null, p_suspended: susp });
    if (error) setErr(friendlyError(error)); else { setMsg("Saved ✓"); load(); }
  };

  return (
    <>
      <Link to="/admin/sellers" className="btn-ghost btn-sm mb-4"><ArrowLeft className="h-4 w-4" />All sellers</Link>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight">{s.business_name || s.full_name}</h1>
          <p className="text-sm text-mut">{s.full_name} · {s.email} · joined {dateOnly(s.created_at)}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <span className={"chip " + STATE_STYLE[st.state]}>{STATE_LABEL[st.state]}</span>
            {s.phone && <a href={`tel:${s.phone}`} className="btn-ghost btn-sm"><Phone className="h-3.5 w-3.5" />{s.phone}</a>}
            {s.phone && <a href={`https://wa.me/88${s.phone}`} target="_blank" rel="noopener" className="btn-ghost btn-sm"><MessageCircle className="h-3.5 w-3.5" />WhatsApp</a>}
          </div>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Plan ends" value={dateOnly(st.end)} sub={st.state === "trial" ? "free trial" : st.state === "paid" ? "paid plan" : "pages offline"} />
        <StatCard label="Paid you" value={taka(paidTotal)} sub={`${pays.filter((p) => p.status === "approved").length} payment(s)`} accent="#6b0f1e" />
        <StatCard label="Pages" value={pages.length} sub={`${pages.filter((p) => p.published).length} published`} />
        <StatCard label="Their orders" value={s.orders} sub={`last 20: ${taka(sales)}`} />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_1.3fr]">
        <div className="card space-y-4 p-5">
          <p className="font-semibold">Manage plan</p>
          <Field label="Paid until" hint="Pages stay online until this date (or the trial end, whichever is later).">
            <input type="date" className="input" value={until} onChange={(e) => setUntil(e.target.value)} />
          </Field>
          <div className="flex flex-wrap gap-1.5">{[1, 3, 6, 12].map((m) => <button key={m} className="btn-ghost btn-sm" onClick={() => addMonths(m)}>+{m} month{m > 1 ? "s" : ""}</button>)}</div>
          <Toggle checked={susp} onChange={setSusp} label="Suspended (all their pages go offline)" />
          {err && <Alert>{err}</Alert>}
          <div className="flex items-center justify-end gap-3">{msg && <span className="text-sm text-emerald-700">{msg}</span>}<button className="btn-primary" onClick={save}>Save</button></div>
        </div>
        <div className="card p-5">
          <p className="mb-3 font-semibold">Payments</p>
          {!pays.length ? <p className="py-6 text-center text-sm text-mut">This seller hasn't paid yet.</p> : (
            <ul className="divide-y divide-line text-sm">{pays.map((p) => (
              <li key={p.id} className="flex items-center justify-between py-2.5"><div><p className="font-medium">{taka(p.amount)} · {p.months} month{p.months > 1 ? "s" : ""}</p><p className="text-xs text-mut">{p.trxid} from {p.sender_number} · {dateTime(p.created_at)}</p></div>
                <span className={"chip capitalize " + (p.status === "approved" ? "bg-emerald-100 text-emerald-800" : p.status === "rejected" ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-800")}>{p.status}</span></li>))}</ul>)}
          {pays.some((p) => p.status === "pending") && <Link to="/admin/payments" className="btn-primary btn-sm mt-3">Review pending payment</Link>}
        </div>
      </div>

      <div className="card mt-5 p-5">
        <p className="mb-3 font-semibold">Landing pages</p>
        {!pages.length ? <p className="text-sm text-mut">No pages yet.</p> : (
          <div className="grid gap-2 sm:grid-cols-2">{pages.map((p) => (
            <div key={p.id} className="flex items-center justify-between rounded-2xl border border-line p-3 text-sm">
              <div className="min-w-0"><p className="truncate font-medium">{p.title}</p><p className="text-xs text-mut">/p/{p.slug} · {p.views} views</p></div>
              <div className="flex items-center gap-2"><span className={"chip " + (p.published ? "bg-emerald-100 text-emerald-800" : "bg-gray-100 text-gray-600")}>{p.published ? "Published" : "Unpublished"}</span>
                {p.published && <a href={`/p/${p.slug}`} target="_blank" rel="noopener" className="rounded-full p-1.5 hover:bg-tile" aria-label="Open"><ExternalLink className="h-4 w-4" /></a>}</div>
            </div>))}</div>)}
      </div>

      <div className="card mt-5 overflow-x-auto p-5">
        <p className="mb-3 font-semibold">Latest orders</p>
        {!orders.length ? <p className="text-sm text-mut">No orders yet.</p> : (
          <table className="w-full min-w-[600px] text-sm"><tbody>{orders.map((o) => (
            <tr key={o.id} className="border-t border-line"><td className="py-2">#{o.order_no}</td><td>{o.customer_name}</td><td className="max-w-[200px] truncate">{o.product_name}</td><td className="text-right font-semibold">{taka(o.total)}</td><td className="pl-3"><StatusChip status={o.status} /></td><td className="text-xs text-mut">{dateTime(o.created_at)}</td></tr>))}</tbody></table>)}
      </div>
    </>
  );
}
