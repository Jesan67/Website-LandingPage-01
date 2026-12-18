import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { friendlyError, supabase } from "../../lib/supabase";
import { useAuth } from "../../lib/auth";
import { Alert, Field, Modal, PageHeader, PageLoader, StatCard } from "../../components/ui";
import { dateOnly, dateTime, taka } from "../../lib/format";

interface Seller { id: string; email: string; full_name: string; phone: string | null; business_name: string | null; created_at: string; trial_ends_at: string; paid_until: string | null; suspended: boolean; is_admin: boolean; pages: number; orders: number }
interface Pay { id: string; seller_id: string; months: number; amount: number; sender_number: string; trxid: string; status: string; created_at: string }

export default function Admin() {
  const { profile } = useAuth();
  const [stats, setStats] = useState<Record<string, number> | null>(null);
  const [sellers, setSellers] = useState<Seller[]>([]);
  const [pays, setPays] = useState<Pay[]>([]);
  const [pl, setPl] = useState({ monthly_price: 500, trial_days: 7, bkash_number: "", whatsapp: "" });
  const [edit, setEdit] = useState<Seller | null>(null);
  const [until, setUntil] = useState(""); const [susp, setSusp] = useState(false);
  const [q, setQ] = useState(""); const [err, setErr] = useState(""); const [msg, setMsg] = useState("");

  const load = async () => {
    const [s, l, p, ps] = await Promise.all([
      supabase.rpc("admin_stats"), supabase.rpc("admin_list_sellers"),
      supabase.from("bill_payments").select("*").order("created_at", { ascending: false }).limit(100),
      supabase.from("platform_settings").select("*").single(),
    ]);
    if (s.error) return setErr(friendlyError(s.error));
    setStats(s.data); setSellers((l.data as Seller[]) ?? []); setPays((p.data as Pay[]) ?? []);
    if (ps.data) setPl({ monthly_price: ps.data.monthly_price, trial_days: ps.data.trial_days, bkash_number: ps.data.bkash_number ?? "", whatsapp: ps.data.whatsapp ?? "" });
  };
  useEffect(() => { load(); }, []);
  if (profile && !profile.is_admin) return <Navigate to="/app" replace />;
  if (!stats) return err ? <Alert>{err}</Alert> : <PageLoader />;
  const name = (id: string) => { const s = sellers.find((x) => x.id === id); return s ? `${s.business_name || s.full_name} (${s.email})` : id.slice(0, 8); };
  const review = async (p: Pay, approve: boolean) => {
    const note = approve ? null : prompt("Why is it rejected? (the seller sees this)") ?? null;
    if (!approve && note === null) return;
    const { error } = await supabase.rpc("admin_review_payment", { p_id: p.id, p_approve: approve, p_note: note });
    if (error) alert(friendlyError(error)); else load();
  };
  const shown = sellers.filter((s) => !q || [s.email, s.full_name, s.phone, s.business_name].join(" ").toLowerCase().includes(q.toLowerCase()));

  return (
    <>
      <PageHeader title="Super admin" text="Everything across all sellers." />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Sellers" value={stats.sellers} sub={`${stats.on_trial} on trial · ${stats.active_paid} paid`} />
        <StatCard label="Live pages" value={stats.pages} />
        <StatCard label="Orders (all)" value={stats.orders} />
        <StatCard label="Your revenue" value={taka(stats.revenue)} sub={`${stats.pending_payments} payment(s) to check`} accent="#e8c27a" />
      </div>

      <div className="card mt-5 p-5">
        <p className="font-semibold">bKash payments to check</p>
        {!pays.length ? <p className="py-6 text-center text-sm text-ink/55">No payments yet.</p> : (
          <div className="mt-3 overflow-x-auto"><table className="w-full min-w-[700px] text-sm">
            <thead className="text-left text-xs uppercase text-ink/50"><tr><th className="pb-2">Seller</th><th className="pb-2">Amount</th><th className="pb-2">From</th><th className="pb-2">TrxID</th><th className="pb-2">Date</th><th className="pb-2" /></tr></thead>
            <tbody>{pays.map((p) => (
              <tr key={p.id} className="border-t border-line">
                <td className="py-2.5 pr-2">{name(p.seller_id)}</td><td>{taka(p.amount)} · {p.months}m</td><td>{p.sender_number}</td><td className="font-mono">{p.trxid}</td><td>{dateTime(p.created_at)}</td>
                <td className="text-right">{p.status === "pending" ? <span className="flex justify-end gap-1.5"><button className="btn-primary btn-sm" onClick={() => review(p, true)}>Approve</button><button className="btn-danger btn-sm" onClick={() => review(p, false)}>Reject</button></span>
                  : <span className={"chip capitalize " + (p.status === "approved" ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-700")}>{p.status}</span>}</td>
              </tr>))}</tbody></table></div>
        )}
        <p className="mt-3 text-xs text-ink/55">Check the TrxID and amount in your bKash app before approving. Approving adds the months after the seller's current end date.</p>
      </div>

      <div className="card mt-5 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2"><p className="font-semibold">Sellers</p><input className="input max-w-xs" placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <div className="mt-3 overflow-x-auto"><table className="w-full min-w-[760px] text-sm">
          <thead className="text-left text-xs uppercase text-ink/50"><tr><th className="pb-2">Seller</th><th className="pb-2">Phone</th><th className="pb-2">Joined</th><th className="pb-2">Plan ends</th><th className="pb-2 text-right">Pages</th><th className="pb-2 text-right">Orders</th><th /></tr></thead>
          <tbody>{shown.map((s) => {
            const end = new Date(Math.max(new Date(s.trial_ends_at).getTime(), s.paid_until ? new Date(s.paid_until).getTime() : 0));
            const live = !s.suspended && end.getTime() > Date.now();
            return (
              <tr key={s.id} className="border-t border-line">
                <td className="py-2.5"><p className="font-medium">{s.business_name || s.full_name}{s.is_admin && <span className="chip ml-1.5 bg-gold-soft text-wine-900">admin</span>}</p><p className="text-xs text-ink/55">{s.email}</p></td>
                <td>{s.phone ?? "—"}</td><td>{dateOnly(s.created_at)}</td>
                <td><span className={live ? "text-emerald-700" : "text-red-600"}>{s.suspended ? "Suspended" : dateOnly(end)}</span><p className="text-xs text-ink/50">{s.paid_until && new Date(s.paid_until) > new Date() ? "paid" : "trial"}</p></td>
                <td className="text-right">{s.pages}</td><td className="text-right">{s.orders}</td>
                <td className="text-right"><button className="btn-ghost btn-sm" onClick={() => { setEdit(s); setUntil((s.paid_until ?? end.toISOString()).slice(0, 10)); setSusp(s.suspended); }}>Manage</button></td>
              </tr>);
          })}</tbody></table></div>
      </div>

      <div className="card mt-5 max-w-2xl p-5">
        <p className="font-semibold">Platform settings</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Field label="Monthly price (৳)"><input className="input" inputMode="numeric" value={pl.monthly_price} onChange={(e) => setPl({ ...pl, monthly_price: Number(e.target.value.replace(/\D/g, "")) || 0 })} /></Field>
          <Field label="Free trial (days)" hint="For new sign-ups only."><input className="input" inputMode="numeric" value={pl.trial_days} onChange={(e) => setPl({ ...pl, trial_days: Number(e.target.value.replace(/\D/g, "")) || 0 })} /></Field>
          <Field label="Your bKash number" hint="Sellers Send Money here."><input className="input" value={pl.bkash_number} onChange={(e) => setPl({ ...pl, bkash_number: e.target.value })} /></Field>
          <Field label="Support WhatsApp" hint="e.g. 8801712345678"><input className="input" value={pl.whatsapp} onChange={(e) => setPl({ ...pl, whatsapp: e.target.value.replace(/\D/g, "") })} /></Field>
        </div>
        {msg && <div className="mt-3"><Alert kind="ok">{msg}</Alert></div>}
        <div className="mt-4 flex justify-end"><button className="btn-primary" onClick={async () => {
          const { error } = await supabase.rpc("admin_update_platform", { p_price: pl.monthly_price, p_trial_days: pl.trial_days, p_bkash: pl.bkash_number, p_whatsapp: pl.whatsapp });
          setMsg(error ? "" : "Saved ✓"); if (error) alert(friendlyError(error));
        }}>Save</button></div>
      </div>

      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit ? `Manage ${edit.business_name || edit.full_name}` : ""}>
        {edit && <div className="space-y-4">
          <Field label="Paid until" hint="Pages stay online until this date (or the trial end, whichever is later)."><input type="date" className="input" value={until} onChange={(e) => setUntil(e.target.value)} /></Field>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-wine-600" checked={susp} onChange={(e) => setSusp(e.target.checked)} />Suspend (takes all their pages offline)</label>
          <div className="flex justify-end gap-2"><button className="btn-ghost" onClick={() => setEdit(null)}>Cancel</button>
            <button className="btn-primary" onClick={async () => {
              const { error } = await supabase.rpc("admin_update_seller", { p_id: edit.id, p_paid_until: until ? until + "T23:59:59+06:00" : null, p_suspended: susp });
              if (error) alert(friendlyError(error)); else { setEdit(null); load(); }
            }}>Save</button></div>
        </div>}
      </Modal>
    </>
  );
}
