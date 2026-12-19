import { useEffect, useState } from "react";
import { friendlyError, me, supabase } from "../../lib/supabase";
import { planStatus, useAuth } from "../../lib/auth";
import { Alert, Field, PageHeader, PageLoader } from "../../components/ui";
import { dateOnly, dateTime, taka } from "../../lib/format";

interface Platform { monthly_price: number; trial_days: number; bkash_number: string | null; whatsapp: string | null }
interface Payment { id: string; months: number; amount: number; trxid: string; sender_number: string; status: string; admin_note: string | null; created_at: string }

export default function Billing() {
  const { session, profile } = useAuth();
  const [pl, setPl] = useState<Platform | null>(null);
  const [rows, setRows] = useState<Payment[]>([]);
  const [months, setMonths] = useState(1);
  const [f, setF] = useState({ sender: "", trxid: "" });
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(""); const [ok, setOk] = useState("");
  const load = async () => {
    const [p, b] = await Promise.all([supabase.from("platform_settings").select("*").single(), supabase.from("bill_payments").select("*").eq("seller_id", me.id).order("created_at", { ascending: false })]);
    setPl(p.data as Platform); setRows((b.data as Payment[]) ?? []);
  };
  useEffect(() => { load(); }, []);
  if (!pl || !profile) return <PageLoader />;
  const plan = planStatus(profile);
  const amount = pl.monthly_price * months;
  const pending = rows.some((r) => r.status === "pending");
  const end = new Date(Math.max(new Date(profile.trial_ends_at).getTime(), profile.paid_until ? new Date(profile.paid_until).getTime() : 0));

  const submit = async () => {
    setErr(""); setOk("");
    const sender = f.sender.replace(/\D/g, "").replace(/^88(?=01)/, "");
    if (!/^01[3-9]\d{8}$/.test(sender)) return setErr("Write the bKash number you sent the money from (01XXXXXXXXX).");
    if (!/^[A-Za-z0-9]{8,12}$/.test(f.trxid.trim())) return setErr("The TrxID is 10 letters/numbers, from your bKash SMS (e.g. BKD4X7Q2LP).");
    setBusy(true);
    const { error } = await supabase.from("bill_payments").insert({ seller_id: session!.user.id, months, amount, sender_number: sender, trxid: f.trxid.trim().toUpperCase() });
    setBusy(false);
    if (error) return setErr(friendlyError(error));
    setOk("Thanks! We'll check your payment and extend your plan — usually within a few hours."); setF({ sender: "", trxid: "" }); load();
  };

  return (
    <>
      <PageHeader title="Billing" text="One simple plan. Up to 5 product pages and unlimited orders." />
      <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
        <div className="card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div><p className="text-sm text-ink/60">Your plan</p><p className="text-2xl font-bold tracking-tight">{plan.label}</p></div>
            <div className="text-right"><p className="text-sm text-ink/60">{plan.active ? "Active until" : "Ended on"}</p><p className="font-semibold">{dateOnly(end)}</p>{plan.active && <p className="text-xs text-ink/55">{plan.daysLeft} days left</p>}</div>
          </div>
          <div className="mt-5 rounded-2xl bg-cream p-4">
            <p className="font-semibold">Pay with bKash (Send Money)</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {[1, 2, 3, 6, 12].map((m) => <button key={m} onClick={() => setMonths(m)} className={"rounded-full px-3.5 py-1.5 text-sm font-semibold " + (months === m ? "bg-wine-700 text-white" : "bg-white ring-1 ring-line")}>{m} month{m > 1 ? "s" : ""}</button>)}
            </div>
            <ol className="mt-4 list-decimal space-y-1.5 pl-5 text-sm">
              <li>Open bKash → <b>Send Money</b> to <b className="text-wine-700">{pl.bkash_number ?? "(number coming soon — message us)"}</b></li>
              <li>Amount: <b>{taka(amount)}</b> ({months} × {taka(pl.monthly_price)})</li>
              <li>Write your sender number and the <b>TrxID</b> from the bKash SMS below.</li>
            </ol>
            {pending ? <div className="mt-4"><Alert kind="info">You have a payment waiting for review. We'll extend your plan as soon as it's checked.</Alert></div> : (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <Field label="Your bKash number"><input className="input" inputMode="tel" placeholder="01XXXXXXXXX" value={f.sender} onChange={(e) => setF({ ...f, sender: e.target.value })} /></Field>
                <Field label="TrxID"><input className="input uppercase" placeholder="BKD4X7Q2LP" value={f.trxid} onChange={(e) => setF({ ...f, trxid: e.target.value })} /></Field>
              </div>
            )}
            {err && <div className="mt-3"><Alert>{err}</Alert></div>}
            {ok && <div className="mt-3"><Alert kind="ok">{ok}</Alert></div>}
            {!pending && <button className="btn-primary mt-4 w-full" disabled={busy || !pl.bkash_number} onClick={submit}>{busy ? "Sending…" : `I've sent ${taka(amount)}`}</button>}
            <p className="mt-3 text-xs text-ink/55">Payments are checked by hand and can't be refunded. Time is added after your current plan ends, so you never lose days.</p>
          </div>
        </div>
        <div className="card p-5">
          <p className="font-semibold">Payment history</p>
          {!rows.length ? <p className="mt-6 text-center text-sm text-ink/55">No payments yet.</p> : (
            <ul className="mt-3 divide-y divide-line text-sm">
              {rows.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-2 py-2.5">
                  <div><p className="font-medium">{taka(r.amount)} · {r.months} month{r.months > 1 ? "s" : ""}</p><p className="text-xs text-ink/50">{r.trxid} · {dateTime(r.created_at)}</p>{r.admin_note && <p className="text-xs text-ink/60">{r.admin_note}</p>}</div>
                  <span className={"chip capitalize " + (r.status === "approved" ? "bg-emerald-100 text-emerald-800" : r.status === "rejected" ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-800")}>{r.status}</span>
                </li>))}
            </ul>
          )}
          {pl.whatsapp && <a className="btn-ghost mt-4 w-full" href={`https://wa.me/${pl.whatsapp}`} target="_blank" rel="noopener">Need help? WhatsApp us</a>}
        </div>
      </div>
    </>
  );
}
