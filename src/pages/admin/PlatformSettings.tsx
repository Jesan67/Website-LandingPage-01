import { useEffect, useState } from "react";
import { friendlyError, supabase } from "../../lib/supabase";
import { Alert, Field, PageHeader, PageLoader } from "../../components/ui";

export default function PlatformSettings() {
  const [pl, setPl] = useState<{ monthly_price: number; trial_days: number; bkash_number: string; whatsapp: string } | null>(null);
  const [msg, setMsg] = useState(""); const [err, setErr] = useState("");
  useEffect(() => {
    supabase.from("platform_settings").select("*").single().then(({ data }) => data && setPl({ monthly_price: data.monthly_price, trial_days: data.trial_days, bkash_number: data.bkash_number ?? "", whatsapp: data.whatsapp ?? "" }));
  }, []);
  if (!pl) return <PageLoader />;
  const save = async () => {
    setMsg(""); setErr("");
    if (pl.bkash_number && !/^01[3-9]\d{8}$/.test(pl.bkash_number)) return setErr("bKash number must look like 01XXXXXXXXX.");
    const { error } = await supabase.rpc("admin_update_platform", { p_price: pl.monthly_price, p_trial_days: pl.trial_days, p_bkash: pl.bkash_number, p_whatsapp: pl.whatsapp });
    if (error) setErr(friendlyError(error)); else setMsg("Saved ✓");
  };
  return (
    <>
      <PageHeader title="Platform settings" text="Price, free trial and how sellers pay you." />
      <div className="card max-w-2xl space-y-4 p-5">
        {!pl.bkash_number && <Alert kind="warn">Add your bKash number — until then sellers can't pay.</Alert>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Monthly price (৳)"><input className="input" inputMode="numeric" value={pl.monthly_price} onChange={(e) => setPl({ ...pl, monthly_price: Number(e.target.value.replace(/\D/g, "")) || 0 })} /></Field>
          <Field label="Free trial (days)" hint="Only for new sign-ups."><input className="input" inputMode="numeric" value={pl.trial_days} onChange={(e) => setPl({ ...pl, trial_days: Math.min(60, Number(e.target.value.replace(/\D/g, "")) || 0) })} /></Field>
          <Field label="Your bKash number (personal)" hint="Sellers Send Money here."><input className="input" inputMode="tel" placeholder="01XXXXXXXXX" value={pl.bkash_number} onChange={(e) => setPl({ ...pl, bkash_number: e.target.value.replace(/\D/g, "").slice(0, 11) })} /></Field>
          <Field label="Support WhatsApp" hint="With 88, e.g. 8801712345678. Shown on the Billing page."><input className="input" value={pl.whatsapp} onChange={(e) => setPl({ ...pl, whatsapp: e.target.value.replace(/\D/g, "") })} /></Field>
        </div>
        {err && <Alert>{err}</Alert>}
        <div className="flex items-center justify-end gap-3">{msg && <span className="text-sm text-emerald-700">{msg}</span>}<button className="btn-primary" onClick={save}>Save</button></div>
      </div>
    </>
  );
}
