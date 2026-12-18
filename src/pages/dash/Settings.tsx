import { useEffect, useState, type ReactNode } from "react";
import { CheckCircle2 } from "lucide-react";
import { friendlyError, supabase } from "../../lib/supabase";
import { useAuth } from "../../lib/auth";
import type { SellerSettings } from "../../lib/types";
import { Alert, Field, PageHeader, PageLoader } from "../../components/ui";

function Card({ title, text, children }: { title: string; text?: string; children: ReactNode }) {
  return <section className="card p-5"><h2 className="font-semibold">{title}</h2>{text && <p className="mt-0.5 text-sm text-ink/60">{text}</p>}<div className="mt-4 space-y-4">{children}</div></section>;
}
function SaveRow({ busy, msg, err, onSave }: { busy: boolean; msg: string; err: string; onSave: () => void }) {
  return <div className="flex items-center justify-end gap-3">{err && <span className="text-sm text-red-600">{err}</span>}{msg && <span className="text-sm text-emerald-700">{msg}</span>}
    <button className="btn-primary" disabled={busy} onClick={onSave}>{busy ? "Saving…" : "Save"}</button></div>;
}
function useSaver() {
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState(""); const [err, setErr] = useState("");
  const run = async (fn: () => Promise<{ error: unknown } | void>) => {
    setBusy(true); setMsg(""); setErr("");
    const r = await fn(); setBusy(false);
    if (r && r.error) setErr(friendlyError(r.error)); else { setMsg("Saved ✓"); setTimeout(() => setMsg(""), 2500); }
  };
  return { busy, msg, err, run, setErr };
}
const KeyBadge = ({ on }: { on: boolean }) => on ? <span className="chip bg-emerald-100 text-emerald-800"><CheckCircle2 className="h-3 w-3" />Connected</span> : <span className="chip bg-gray-100 text-gray-600">Not set</span>;

export default function Settings() {
  const { session, profile, settings, refresh } = useAuth();
  const [p, setP] = useState({ full_name: "", phone: "", business_name: "", fb_page: "", address: "" });
  const [s, setS] = useState<SellerSettings | null>(null);
  const [secrets, setSecrets] = useState({ capi: false, steadfast: false, pathao: false });
  const [keys, setKeys] = useState({ capi_token: "", steadfast_api_key: "", steadfast_secret_key: "", pathao_client_id: "", pathao_client_secret: "", pathao_username: "", pathao_password: "" });
  const [stores, setStores] = useState<{ id: string; name: string }[] | null>(null);
  const [pw, setPw] = useState("");
  const a = useSaver(), b = useSaver(), c = useSaver(), d = useSaver(), e = useSaver();

  const loadSecrets = () => supabase.rpc("seller_secret_status").then(({ data }) => data && setSecrets(data));
  useEffect(() => {
    if (profile) setP({ full_name: profile.full_name, phone: profile.phone ?? "", business_name: profile.business_name ?? "", fb_page: profile.fb_page ?? "", address: profile.address ?? "" });
    if (settings) setS(settings);
    loadSecrets();
  }, [profile, settings]);
  if (!s) return <PageLoader />;
  const setNum = (k: keyof SellerSettings) => (ev: React.ChangeEvent<HTMLInputElement>) => setS({ ...s, [k]: Number(ev.target.value.replace(/\D/g, "")) || 0 });
  const saveKeys = (pick: (keyof typeof keys)[]) => async () => {
    const body: Record<string, string> = {};
    pick.forEach((k) => { if (keys[k].trim()) body[k] = keys[k].trim(); });
    if (!Object.keys(body).length) return { error: new Error("Type the new key(s) first.") };
    const r = await supabase.rpc("set_seller_secrets", { p: body });
    if (!r.error) { setKeys((x) => ({ ...x, ...Object.fromEntries(pick.map((k) => [k, ""])) })); loadSecrets(); }
    return r;
  };
  const clearKeys = async (pick: (keyof typeof keys)[]) => {
    if (!confirm("Remove these keys?")) return;
    await supabase.rpc("set_seller_secrets", { p: Object.fromEntries(pick.map((k) => [k, ""])) }); loadSecrets();
  };

  return (
    <>
      <PageHeader title="Settings" />
      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Your business" text="Shown to the platform admin; customers don't see this.">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Your name"><input className="input" value={p.full_name} onChange={(ev) => setP({ ...p, full_name: ev.target.value })} /></Field>
            <Field label="Mobile"><input className="input" value={p.phone} onChange={(ev) => setP({ ...p, phone: ev.target.value.replace(/\D/g, "").slice(0, 11) })} /></Field>
          </div>
          <Field label="Business / page name"><input className="input" value={p.business_name} onChange={(ev) => setP({ ...p, business_name: ev.target.value })} /></Field>
          <Field label="Facebook page link"><input className="input" value={p.fb_page} onChange={(ev) => setP({ ...p, fb_page: ev.target.value })} /></Field>
          <Field label="Business address"><input className="input" value={p.address} onChange={(ev) => setP({ ...p, address: ev.target.value })} /></Field>
          <SaveRow {...a} onSave={() => a.run(async () => {
            if (p.phone && !/^01[3-9]\d{8}$/.test(p.phone)) return { error: new Error("Mobile must look like 01XXXXXXXXX.") };
            const r = await supabase.from("profiles").update({ ...p, phone: p.phone || null }).eq("id", session!.user.id); await refresh(); return r;
          })} />
        </Card>

        <Card title="Delivery & order form" text="Used by every order form. Changes apply right away.">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Area 1 name"><input className="input font-bn" value={s.inside_label} onChange={(ev) => setS({ ...s, inside_label: ev.target.value })} /></Field>
            <Field label="Area 1 delivery (৳)"><input className="input" inputMode="numeric" value={s.delivery_inside} onChange={setNum("delivery_inside")} /></Field>
            <Field label="Area 2 name"><input className="input font-bn" value={s.outside_label} onChange={(ev) => setS({ ...s, outside_label: ev.target.value })} /></Field>
            <Field label="Area 2 delivery (৳)"><input className="input" inputMode="numeric" value={s.delivery_outside} onChange={setNum("delivery_outside")} /></Field>
          </div>
          <Field label="WhatsApp number" hint="With country code, e.g. 8801712345678. Shows a WhatsApp button on your pages."><input className="input" value={s.whatsapp ?? ""} onChange={(ev) => setS({ ...s, whatsapp: ev.target.value.replace(/\D/g, "") || null })} /></Field>
          <Field label="Block risky numbers" hint="Refuse orders from numbers with this many cancelled/returned orders on the platform. 0 = never block.">
            <input className="input" inputMode="numeric" value={s.fraud_block_after} onChange={setNum("fraud_block_after")} />
          </Field>
          <SaveRow {...b} onSave={() => b.run(async () => {
            const r = await supabase.from("seller_settings").update({ inside_label: s.inside_label, outside_label: s.outside_label, delivery_inside: s.delivery_inside, delivery_outside: s.delivery_outside, whatsapp: s.whatsapp, fraud_block_after: Math.min(50, s.fraud_block_after) }).eq("seller_id", s.seller_id);
            await refresh(); return r;
          })} />
        </Card>

        <Card title="Facebook Pixel & Conversions API" text="Track PageView, ViewContent, InitiateCheckout and Purchase. Purchases are also sent from our server (CAPI), so iPhone and ad-blocker sales are counted too.">
          <Field label="Pixel ID" hint="Events Manager → your Pixel → Settings. Numbers only."><input className="input" value={s.pixel_id ?? ""} onChange={(ev) => setS({ ...s, pixel_id: ev.target.value.replace(/\D/g, "") || null })} /></Field>
          <SaveRow {...c} onSave={() => c.run(async () => { const r = await supabase.from("seller_settings").update({ pixel_id: s.pixel_id }).eq("seller_id", s.seller_id); await refresh(); return r; })} />
          <div className="border-t border-line pt-4">
            <div className="flex items-center justify-between"><span className="label !mb-0">Conversions API access token</span><KeyBadge on={secrets.capi} /></div>
            <p className="mb-2 mt-1 text-xs text-ink/55">Events Manager → Settings → Conversions API → Generate access token. Stored secretly; it can't be shown again.</p>
            <input className="input" type="password" placeholder={secrets.capi ? "•••••••• (type to replace)" : "Paste token"} value={keys.capi_token} onChange={(ev) => setKeys({ ...keys, capi_token: ev.target.value })} />
            <div className="mt-3 flex justify-between">{secrets.capi ? <button className="text-xs text-red-600 underline" onClick={() => clearKeys(["capi_token"])}>Remove</button> : <span />}
              <SaveRow {...d} onSave={() => d.run(saveKeys(["capi_token"]))} /></div>
          </div>
        </Card>

        <Card title="Courier: Steadfast" text="Book parcels from the order screen. Keys from Steadfast merchant panel → API.">
          <div className="flex justify-end"><KeyBadge on={secrets.steadfast} /></div>
          <Field label="API key"><input className="input" type="password" placeholder={secrets.steadfast ? "•••••••• (type to replace)" : ""} value={keys.steadfast_api_key} onChange={(ev) => setKeys({ ...keys, steadfast_api_key: ev.target.value })} /></Field>
          <Field label="Secret key"><input className="input" type="password" placeholder={secrets.steadfast ? "•••••••• (type to replace)" : ""} value={keys.steadfast_secret_key} onChange={(ev) => setKeys({ ...keys, steadfast_secret_key: ev.target.value })} /></Field>
          <div className="flex justify-between">{secrets.steadfast ? <button className="text-xs text-red-600 underline" onClick={() => clearKeys(["steadfast_api_key", "steadfast_secret_key"])}>Remove</button> : <span />}
            <SaveRow {...e} onSave={() => e.run(saveKeys(["steadfast_api_key", "steadfast_secret_key"]))} /></div>
        </Card>

        <Card title="Courier: Pathao" text="Pathao merchant panel → Developer API: client ID and secret, plus your Pathao login.">
          <PathaoKeys secrets={secrets} keys={keys} setKeys={setKeys} saveKeys={saveKeys} clearKeys={clearKeys} />
          {secrets.pathao && (
            <div className="space-y-3 border-t border-line pt-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Mode"><select className="input" value={s.pathao_mode} onChange={(ev) => setS({ ...s, pathao_mode: ev.target.value as "live" })}><option value="live">Live</option><option value="sandbox">Sandbox (testing)</option></select></Field>
                <Field label="Pickup store">
                  <div className="flex gap-2">
                    <select className="input" value={s.pathao_store_id ?? ""} onChange={(ev) => setS({ ...s, pathao_store_id: ev.target.value || null })}>
                      <option value="">{stores ? "— choose —" : s.pathao_store_id ? `Store ${s.pathao_store_id}` : "Load your stores →"}</option>
                      {stores?.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                    </select>
                    <button className="btn-ghost btn-sm" onClick={async () => {
                      await supabase.from("seller_settings").update({ pathao_mode: s.pathao_mode }).eq("seller_id", s.seller_id);
                      const { data } = await supabase.functions.invoke("courier", { body: { action: "pathao_stores" } });
                      if (data?.stores) setStores(data.stores); else alert(data?.error ?? "Could not load stores. Check your keys.");
                    }}>Load</button>
                  </div>
                </Field>
              </div>
              <SaveRow busy={false} msg="" err="" onSave={async () => { await supabase.from("seller_settings").update({ pathao_mode: s.pathao_mode, pathao_store_id: s.pathao_store_id }).eq("seller_id", s.seller_id); await refresh(); alert("Saved"); }} />
            </div>
          )}
          <div className="border-t border-line pt-4">
            <Field label="Default courier on the order screen">
              <select className="input" value={s.default_courier ?? ""} onChange={async (ev) => { const v = (ev.target.value || null) as SellerSettings["default_courier"]; setS({ ...s, default_courier: v }); await supabase.from("seller_settings").update({ default_courier: v }).eq("seller_id", s.seller_id); refresh(); }}>
                <option value="">None</option><option value="steadfast">Steadfast</option><option value="pathao">Pathao</option>
              </select>
            </Field>
          </div>
        </Card>

        <Card title="Password">
          <Field label="New password" hint="At least 8 characters."><input className="input" type="password" autoComplete="new-password" value={pw} onChange={(ev) => setPw(ev.target.value)} /></Field>
          <SaveRow busy={false} msg="" err="" onSave={async () => {
            if (pw.length < 8) return alert("Password must be at least 8 characters.");
            const { error } = await supabase.auth.updateUser({ password: pw }); alert(error ? friendlyError(error) : "Password changed."); setPw("");
          }} />
        </Card>
      </div>
      <div className="mt-5"><Alert kind="info">Secret keys are stored so that only our server can read them. Nobody (not even you) can see them again after saving — just type new ones to replace them.</Alert></div>
    </>
  );
}

function PathaoKeys({ secrets, keys, setKeys, saveKeys, clearKeys }: {
  secrets: { pathao: boolean }; keys: Record<string, string>; setKeys: (k: any) => void;
  saveKeys: (pick: any[]) => () => Promise<{ error: unknown }>; clearKeys: (pick: any[]) => void;
}) {
  const sv = useSaver();
  const f = ["pathao_client_id", "pathao_client_secret", "pathao_username", "pathao_password"];
  const labels: Record<string, string> = { pathao_client_id: "Client ID", pathao_client_secret: "Client secret", pathao_username: "Pathao login email", pathao_password: "Pathao login password" };
  return (
    <>
      <div className="flex justify-end"><KeyBadge on={secrets.pathao} /></div>
      <div className="grid gap-3 sm:grid-cols-2">
        {f.map((k) => <Field key={k} label={labels[k]}><input className="input" type={k === "pathao_username" ? "email" : "password"} placeholder={secrets.pathao ? "•••••••• (type to replace)" : ""} value={keys[k]} onChange={(ev) => setKeys({ ...keys, [k]: ev.target.value })} /></Field>)}
      </div>
      <div className="flex justify-between">{secrets.pathao ? <button className="text-xs text-red-600 underline" onClick={() => clearKeys(f)}>Remove</button> : <span />}
        <SaveRow {...sv} onSave={() => sv.run(saveKeys(f))} /></div>
    </>
  );
}
