import { useCallback, useEffect, useState } from "react";
import { Download, MessageCircle, Phone, Search, ShieldAlert, ShoppingBag, Truck } from "lucide-react";
import { friendlyError, me, supabase } from "../../lib/supabase";
import { useAuth } from "../../lib/auth";
import type { Order } from "../../lib/types";
import { Alert, Empty, Field, Modal, PageHeader, Spinner, StatusChip } from "../../components/ui";
import { STATUSES, dateTime, downloadCsv, taka } from "../../lib/format";

const PER = 50;
interface Fraud { total: number; delivered: number; cancelled: number; returned: number; sellers: number; pathao?: { success_rate: number | null; total: number | null; delivered: number | null; rating: string | null } | null }

export function FraudBadge({ f }: { f: Fraud }) {
  const bad = f.cancelled + f.returned;
  const done = f.delivered + bad;
  const rate = done ? Math.round((f.delivered / done) * 100) : null;
  const risk = bad >= 3 || (rate !== null && rate < 50 && done >= 2) ? "high" : bad >= 1 ? "medium" : "low";
  const cls = { high: "border-red-200 bg-red-50 text-red-800", medium: "border-amber-200 bg-amber-50 text-amber-900", low: "border-emerald-200 bg-emerald-50 text-emerald-800" }[risk];
  return (
    <div className={"rounded-xl border p-3 text-sm " + cls}>
      <p className="font-semibold">{risk === "high" ? "⚠️ High risk number" : risk === "medium" ? "Check before sending" : "✅ Looks safe"}</p>
      <p className="mt-1">On StoreForge Landing Pages: {f.total} order{f.total === 1 ? "" : "s"} with {f.sellers} seller{f.sellers === 1 ? "" : "s"} · {f.delivered} delivered · {f.cancelled} cancelled · {f.returned} returned{rate !== null && ` · ${rate}% success`}</p>
      {f.pathao && <p className="mt-1">Pathao: {f.pathao.success_rate ?? "?"}% success{f.pathao.total !== null && ` (${f.pathao.delivered}/${f.pathao.total} delivered)`}{f.pathao.rating && ` · ${f.pathao.rating}`}</p>}
    </div>
  );
}

function OrderDrawer({ order, onClose, onSaved }: { order: Order; onClose: () => void; onSaved: () => void }) {
  const { settings } = useAuth();
  const [o, setO] = useState(order);
  const [fraud, setFraud] = useState<Fraud | null>(null);
  const [busy, setBusy] = useState(""); const [err, setErr] = useState(""); const [ok, setOk] = useState("");
  const [courier, setCourier] = useState<"steadfast" | "pathao">(settings?.default_courier ?? "steadfast");

  const checkFraud = async () => {
    setBusy("fraud"); setErr("");
    const { data, error } = await supabase.rpc("fraud_check", { p_phone: o.phone });
    let pathao = null;
    const fx = await supabase.functions.invoke("courier", { body: { action: "fraud", phone: o.phone } });
    if (!fx.error && fx.data?.pathao) pathao = fx.data.pathao;
    setBusy("");
    if (error) setErr(friendlyError(error)); else setFraud({ ...(data as Fraud), pathao });
  };
  useEffect(() => { checkFraud(); }, []); // eslint-disable-line

  const save = async (patch: Partial<Order>) => {
    setBusy("save"); setErr(""); setOk("");
    const { data, error } = await supabase.from("orders").update(patch).eq("id", o.id).select().single();
    setBusy("");
    if (error) return setErr(friendlyError(error));
    setO(data as Order); setOk("Saved."); onSaved();
  };
  const book = async () => {
    if (!confirm(`Send order #${o.order_no} to ${courier === "steadfast" ? "Steadfast" : "Pathao"} with ${taka(o.total)} cash to collect?`)) return;
    setBusy("book"); setErr(""); setOk("");
    const { data, error } = await supabase.functions.invoke("courier", { body: { action: "book", order_id: o.id, provider: courier } });
    setBusy("");
    const msg = (data as { error?: string })?.error ?? (error ? await (error as { context?: Response }).context?.json?.().then((j: { error?: string }) => j.error).catch(() => null) ?? error.message : null);
    if (msg) return setErr(msg);
    setO(data.order as Order); setOk(`Booked. Parcel ${data.order.consignment_id}.`); onSaved();
  };
  const wa = "88" + o.phone;

  return (
    <Modal open onClose={onClose} title={`Order #${o.order_no}`} wide>
      <div className="grid gap-5 md:grid-cols-[1.1fr_1fr]">
        <div className="space-y-4">
          <div className="card p-4">
            <div className="flex items-start justify-between"><div><p className="text-lg font-semibold">{o.customer_name}</p><p className="text-sm text-ink/60">{dateTime(o.created_at)}{o.source && ` · from ${o.source}`}</p></div><StatusChip status={o.status} /></div>
            <p className="mt-3 font-bn text-sm">{o.address}</p>
            <p className="text-xs text-ink/55">{o.area === "inside" ? settings?.inside_label : settings?.outside_label}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <a href={`tel:${o.phone}`} className="btn-ghost btn-sm"><Phone className="h-3.5 w-3.5" />{o.phone}</a>
              <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener" className="btn-ghost btn-sm"><MessageCircle className="h-3.5 w-3.5" />WhatsApp</a>
            </div>
            {o.note && <p className="mt-3 rounded-lg bg-cream p-2.5 text-sm"><b>Customer note:</b> {o.note}</p>}
          </div>
          <div className="card p-4 text-sm">
            <div className="flex justify-between font-semibold"><span>{o.product_name} × {o.quantity}</span><span>{taka(o.subtotal)}</span></div>
            <div className="mt-1 flex justify-between text-ink/60"><span>Delivery</span><span>{taka(o.delivery_charge)}</span></div>
            <div className="mt-2 flex justify-between border-t border-line pt-2 text-base font-bold"><span>Cash to collect</span><span className="text-wine-700">{taka(o.total)}</span></div>
          </div>
          <div>
            <p className="label flex items-center gap-1.5"><ShieldAlert className="h-4 w-4" />Fraud check</p>
            {busy === "fraud" ? <Spinner /> : fraud ? <FraudBadge f={fraud} /> : <button className="btn-ghost btn-sm" onClick={checkFraud}>Check this number</button>}
          </div>
        </div>
        <div className="space-y-4">
          <Field label="Status">
            <select className="input capitalize" value={o.status} onChange={(e) => save({ status: e.target.value })} disabled={!!busy}>
              {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </Field>
          <Field label="Private note"><textarea className="input min-h-[70px]" defaultValue={o.admin_note ?? ""} onBlur={(e) => e.target.value !== (o.admin_note ?? "") && save({ admin_note: e.target.value || null })} placeholder="Only you see this" /></Field>
          <div className="card p-4">
            <p className="label flex items-center gap-1.5"><Truck className="h-4 w-4" />Courier</p>
            {o.consignment_id ? (
              <div className="text-sm"><p><b className="capitalize">{o.courier}</b> · Parcel <b>{o.consignment_id}</b></p>
                {o.tracking_code && <p>Tracking: {o.tracking_code}</p>}
                {o.courier_status && <p className="text-ink/60">Courier status: {o.courier_status}</p>}
                <button className="btn-ghost btn-sm mt-2" disabled={busy === "status"} onClick={async () => {
                  setBusy("status"); const { data } = await supabase.functions.invoke("courier", { body: { action: "status", order_id: o.id } });
                  setBusy(""); if (data?.order) { setO(data.order); onSaved(); } else setErr(data?.error ?? "Could not get the status.");
                }}>Refresh status</button></div>
            ) : (
              <div className="space-y-2.5">
                <div className="grid grid-cols-2 gap-2">
                  {(["steadfast", "pathao"] as const).map((c) => (
                    <button key={c} onClick={() => setCourier(c)} className={"rounded-xl border-2 px-3 py-2 text-sm font-semibold capitalize " + (courier === c ? "border-wine-600 bg-wine-50 text-wine-800" : "border-line")}>{c}</button>))}
                </div>
                <button className="btn-primary w-full" disabled={!!busy || ["cancelled", "returned", "delivered"].includes(o.status)} onClick={book}>{busy === "book" ? "Booking…" : "Send to courier"}</button>
                <p className="text-xs text-ink/50">Add your courier keys in Settings first. The order is marked “shipped”.</p>
              </div>
            )}
          </div>
          {err && <Alert>{err}</Alert>}
          {ok && <Alert kind="ok">{ok}</Alert>}
          <button className="btn-danger btn-sm" onClick={async () => { if (confirm("Delete this order for good?")) { await supabase.from("orders").delete().eq("id", o.id); onSaved(); onClose(); } }}>Delete order</button>
        </div>
      </div>
    </Modal>
  );
}

export default function Orders() {
  const [rows, setRows] = useState<Order[] | null>(null);
  const [count, setCount] = useState(0); const [counts, setCounts] = useState<Record<string, number>>({});
  const [status, setStatus] = useState("all"); const [q, setQ] = useState(""); const [from, setFrom] = useState(""); const [to, setTo] = useState("");
  const [pageNo, setPageNo] = useState(0); const [open, setOpen] = useState<Order | null>(null);
  const [sel, setSel] = useState<Set<string>>(new Set());

  const load = useCallback(async () => {
    let query = supabase.from("orders").select("*", { count: "exact" }).eq("seller_id", me.id).order("created_at", { ascending: false }).range(pageNo * PER, pageNo * PER + PER - 1);
    if (status !== "all") query = query.eq("status", status);
    if (from) query = query.gte("created_at", from + "T00:00:00+06:00");
    if (to) query = query.lte("created_at", to + "T23:59:59+06:00");
    const term = q.trim().replace(/[,()%]/g, "");
    if (term) query = /^\d+$/.test(term) && term.length <= 7 ? query.eq("order_no", Number(term)) : query.or(`customer_name.ilike.%${term}%,phone.ilike.%${term}%,product_name.ilike.%${term}%`);
    const { data, count: c } = await query;
    setRows((data as Order[]) ?? []); setCount(c ?? 0);
    const all = await supabase.from("orders").select("status").eq("seller_id", me.id);
    const m: Record<string, number> = { all: all.data?.length ?? 0 };
    (all.data ?? []).forEach((r: { status: string }) => { m[r.status] = (m[r.status] ?? 0) + 1; });
    setCounts(m);
  }, [status, q, from, to, pageNo]);
  useEffect(() => { const t = setTimeout(load, q ? 300 : 0); return () => clearTimeout(t); }, [load, q]);

  const bulk = async (s: string) => {
    if (!sel.size || !confirm(`Mark ${sel.size} order(s) as ${s}?`)) return;
    await supabase.from("orders").update({ status: s }).in("id", [...sel]); setSel(new Set()); load();
  };
  const exportCsv = () => downloadCsv(`orders-${new Date().toISOString().slice(0, 10)}.csv`, (rows ?? []).filter((r) => !sel.size || sel.has(r.id)).map((r) => ({
    Order: r.order_no, Date: dateTime(r.created_at), Name: r.customer_name, Phone: r.phone, Address: r.address, Area: r.area,
    Product: r.product_name, Qty: r.quantity, Subtotal: r.subtotal, Delivery: r.delivery_charge, Total: r.total, Status: r.status, Note: r.note ?? "", Courier: r.courier ?? "", Parcel: r.consignment_id ?? "",
  })));

  return (
    <>
      <PageHeader title="Orders" text={`${count} order${count === 1 ? "" : "s"} found`} actions={<button className="btn-ghost" onClick={exportCsv} disabled={!rows?.length}><Download className="h-4 w-4" />Export CSV</button>} />
      <div className="mb-3 flex gap-1.5 overflow-x-auto pb-1 scrollbar-thin">
        {["all", ...STATUSES].map((s) => (
          <button key={s} onClick={() => { setStatus(s); setPageNo(0); }} className={"chip flex-none px-3 py-1.5 text-xs capitalize " + (status === s ? "bg-wine-700 text-white" : "bg-white text-ink/70 ring-1 ring-line hover:ring-wine-500")}>
            {s} <span className="opacity-70">{counts[s] ?? 0}</span></button>))}
      </div>
      <div className="card mb-4 grid gap-2 p-3 sm:grid-cols-[1fr_auto_auto]">
        <div className="relative"><Search className="absolute left-3 top-3 h-4 w-4 text-ink/40" /><input className="input pl-9" placeholder="Search name, phone, product or order no." value={q} onChange={(e) => { setQ(e.target.value); setPageNo(0); }} /></div>
        <input type="date" className="input" value={from} onChange={(e) => { setFrom(e.target.value); setPageNo(0); }} aria-label="From" />
        <input type="date" className="input" value={to} onChange={(e) => { setTo(e.target.value); setPageNo(0); }} aria-label="To" />
      </div>
      {sel.size > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl bg-wine-50 px-3 py-2 text-sm">
          <b>{sel.size} selected</b><span className="text-ink/50">Mark as:</span>
          {["confirmed", "processing", "shipped", "delivered", "cancelled"].map((s) => <button key={s} className="btn-ghost btn-sm capitalize" onClick={() => bulk(s)}>{s}</button>)}
          <button className="ml-auto text-xs underline" onClick={() => setSel(new Set())}>Clear</button>
        </div>
      )}
      {!rows ? <Spinner /> : !rows.length ? <Empty icon={<ShoppingBag />} title="No orders found" text="Orders from your published pages show up here straight away." /> : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="border-b border-line bg-cream/60 text-left text-xs uppercase tracking-wide text-ink/55">
              <tr><th className="w-10 p-3"><input type="checkbox" className="accent-wine-600" checked={sel.size === rows.length} onChange={(e) => setSel(e.target.checked ? new Set(rows.map((r) => r.id)) : new Set())} /></th>
                <th className="p-3">Order</th><th className="p-3">Customer</th><th className="p-3">Product</th><th className="p-3 text-right">Total</th><th className="p-3">Status</th><th className="p-3">Courier</th></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} onClick={() => setOpen(r)} className="cursor-pointer border-b border-line/70 last:border-0 hover:bg-cream/60">
                  <td className="p-3" onClick={(e) => e.stopPropagation()}><input type="checkbox" className="accent-wine-600" checked={sel.has(r.id)} onChange={(e) => { const n = new Set(sel); e.target.checked ? n.add(r.id) : n.delete(r.id); setSel(n); }} /></td>
                  <td className="p-3"><b>#{r.order_no}</b><div className="text-xs text-ink/50">{dateTime(r.created_at)}</div></td>
                  <td className="p-3"><div className="font-medium">{r.customer_name}</div><div className="text-xs text-ink/55">{r.phone}</div></td>
                  <td className="p-3"><div className="max-w-[220px] truncate">{r.product_name}</div><div className="text-xs text-ink/55">× {r.quantity}</div></td>
                  <td className="p-3 text-right font-semibold">{taka(r.total)}</td>
                  <td className="p-3"><StatusChip status={r.status} /></td>
                  <td className="p-3 text-xs capitalize text-ink/60">{r.courier ? `${r.courier} · ${r.consignment_id}` : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="flex items-center justify-between p-3 text-sm text-ink/60">
            <span>Page {pageNo + 1} of {Math.max(1, Math.ceil(count / PER))}</span>
            <div className="flex gap-2"><button className="btn-ghost btn-sm" disabled={!pageNo} onClick={() => setPageNo(pageNo - 1)}>Previous</button>
              <button className="btn-ghost btn-sm" disabled={(pageNo + 1) * PER >= count} onClick={() => setPageNo(pageNo + 1)}>Next</button></div>
          </div>
        </div>
      )}
      {open && <OrderDrawer order={open} onClose={() => setOpen(null)} onSaved={load} />}
    </>
  );
}
