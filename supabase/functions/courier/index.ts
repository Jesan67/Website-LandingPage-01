// Courier booking (Steadfast, Pathao), courier status, Pathao stores and Pathao fraud check.
// Each seller uses THEIR OWN courier keys, stored in seller_secrets (never sent to the browser).
import { createClient } from "jsr:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

class CourierError extends Error {}
const clean = (v: unknown, max: number) => String(v ?? "").replace(/[{};<>$]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
const bdPhone = (v: string) => { const d = v.replace(/\D/g, ""); return /^8801\d{9}$/.test(d) ? d.slice(2) : d; };
const tfetch = (url: string, init: RequestInit = {}, ms = 20000) => fetch(url, { ...init, signal: AbortSignal.timeout(ms) });
function firstMessage(body: Record<string, unknown> | null): string | null {
  if (!body) return null;
  const errors = body.errors;
  if (errors && typeof errors === "object") for (const v of Object.values(errors as Record<string, unknown>)) {
    if (Array.isArray(v) && v.length) return String(v[0]).slice(0, 300);
    if (typeof v === "string" && v) return v.slice(0, 300);
  }
  for (const k of ["message", "error"]) if (typeof body[k] === "string" && body[k]) return String(body[k]).slice(0, 300);
  return null;
}

// ───────── Steadfast ─────────
const SF = "https://portal.packzy.com/api/v1";
async function sfCall(keys: { api_key: string; secret_key: string }, path: string, init: RequestInit = {}) {
  let res: Response;
  try { res = await tfetch(SF + path, { ...init, headers: { "Api-Key": keys.api_key, "Secret-Key": keys.secret_key, "Content-Type": "application/json", Accept: "application/json" } }); }
  catch { throw new CourierError("Steadfast did not answer in time. Try again."); }
  const body = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  const status = typeof body?.status === "number" ? (body.status as number) : res.status;
  if ([401, 403].includes(res.status) || [401, 403].includes(status)) throw new CourierError("Steadfast rejected your API keys. Check them in Settings.");
  if (!res.ok || status >= 400 || !body) throw new CourierError(firstMessage(body) ?? `Steadfast error ${res.status}.`);
  return body;
}

// ───────── Pathao ─────────
type PK = { client_id: string; client_secret: string; username: string; password: string; access_token?: string | null; expires_at?: number | null };
function pathaoStatus(raw: string) {
  const s = raw.trim().toLowerCase().replace(/^order\./, "").replace(/[\s-]+/g, "_");
  const map: Record<string, string> = { delivered: "delivered", partial_delivery: "partial_delivered", return: "returned", returned: "returned", paid_return: "returned", pickup_cancelled: "cancelled", cancelled: "cancelled", on_hold: "hold", hold: "hold" };
  return map[s] ?? (s || "unknown");
}
function pathao(keys: PK, mode: string, sellerId: string) {
  const base = (mode === "sandbox" ? "https://courier-api-sandbox.pathao.com" : "https://api-hermes.pathao.com") + "/aladdin/api/v1";
  const token = async (force = false) => {
    const now = Math.floor(Date.now() / 1000);
    if (!force && keys.access_token && (keys.expires_at ?? 0) > now + 300) return keys.access_token;
    let res: Response;
    try { res = await tfetch(`${base}/issue-token`, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ client_id: keys.client_id, client_secret: keys.client_secret, grant_type: "password", username: keys.username, password: keys.password }) }); }
    catch { throw new CourierError("Pathao did not answer in time."); }
    const body = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    const access = typeof body?.access_token === "string" ? body.access_token : "";
    if (!res.ok || !access) throw new CourierError(res.status < 500 ? "Pathao rejected your keys or login. Check them in Settings." : firstMessage(body) ?? `Pathao error ${res.status}.`);
    keys.access_token = access; keys.expires_at = now + (Number(body?.expires_in) || 3600);
    await admin.from("seller_secrets").update({ pathao_access_token: access, pathao_expires_at: keys.expires_at }).eq("seller_id", sellerId);
    return access;
  };
  const call = async (path: string, init: RequestInit = {}, retry = true): Promise<Record<string, unknown>> => {
    const t = await token();
    let res: Response;
    try { res = await tfetch(base + path, { ...init, headers: { Authorization: `Bearer ${t}`, "Content-Type": "application/json", Accept: "application/json" } }); }
    catch { throw new CourierError("Pathao did not answer in time."); }
    if (res.status === 401 && retry) { await token(true); return call(path, init, false); }
    const body = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    if (res.status === 401 || res.status === 403) throw new CourierError("Pathao rejected your keys. Check them in Settings.");
    if (!res.ok || !body) { const e = new CourierError(firstMessage(body) ?? `Pathao error ${res.status}.`); (e as CourierError & { status?: number }).status = res.status; throw e; }
    return body;
  };
  const list = (b: Record<string, unknown>) => { const d = b.data as any; return Array.isArray(d) ? d : Array.isArray(d?.data) ? d.data : []; };
  return {
    stores: async () => list(await call("/stores")).map((s: any) => ({ id: String(s.store_id), name: String(s.store_name ?? "") })),
    create: async (p: Record<string, unknown>) => {
      const b = await call("/orders", { method: "POST", body: JSON.stringify(p) });
      const d = (b.data ?? {}) as Record<string, unknown>;
      if (d.consignment_id == null) throw new CourierError(firstMessage(b) ?? "Pathao did not return a parcel number.");
      return { consignment_id: String(d.consignment_id), status: pathaoStatus(String(d.order_status ?? "pending")) };
    },
    status: async (cid: string) => { const b = await call(`/orders/${encodeURIComponent(cid)}/info`); const d = (b.data ?? {}) as any; return pathaoStatus(String(d.order_status_slug ?? d.order_status ?? "unknown")); },
    success: async (phone: string) => {
      const send = (path: string) => call(path, { method: "POST", body: JSON.stringify({ phone: bdPhone(phone) }) });
      let b: Record<string, unknown>;
      try { b = await send("/user/success"); } catch (e) { if ((e as { status?: number }).status === 404) b = await send("/user/success-rate"); else throw e; }
      const d = (b.data ?? {}) as any; const c = d.customer ?? {};
      const num = (v: unknown) => (v == null || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
      return { rating: typeof d.customer_rating === "string" ? d.customer_rating : null, success_rate: num(d.success_rate), total: num(c.total_delivery ?? d.total_delivery), delivered: num(c.successful_delivery ?? d.successful_delivery) };
    },
  };
}

// Courier words → our order statuses
const toOrderStatus = (s: string) => ({ delivered: "delivered", partial_delivered: "delivered", cancelled: "cancelled", returned: "returned", hold: "hold" } as Record<string, string>)[s];

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    const { data: u } = await admin.auth.getUser(jwt);
    if (!u?.user) return json({ error: "Please log in again." }, 401);
    const sid = u.user.id;
    const body = await req.json().catch(() => ({}));
    const [{ data: sec }, { data: st }] = await Promise.all([
      admin.from("seller_secrets").select("*").eq("seller_id", sid).maybeSingle(),
      admin.from("seller_settings").select("*").eq("seller_id", sid).single(),
    ]);
    const hasPathao = !!(sec?.pathao_client_id && sec?.pathao_client_secret && sec?.pathao_username && sec?.pathao_password);
    const pk = (): PK => ({ client_id: sec!.pathao_client_id, client_secret: sec!.pathao_client_secret, username: sec!.pathao_username, password: sec!.pathao_password, access_token: sec!.pathao_access_token, expires_at: sec!.pathao_expires_at });

    if (body.action === "pathao_stores") {
      if (!hasPathao) return json({ error: "Save your Pathao keys first." });
      return json({ stores: await pathao(pk(), st.pathao_mode, sid).stores() });
    }
    if (body.action === "fraud") {
      // Optional extra check through the seller's own Pathao account
      if (!hasPathao || !/^01[3-9]\d{8}$/.test(bdPhone(String(body.phone ?? "")))) return json({ pathao: null });
      // only for the seller's own customers
      const { count } = await admin.from("orders").select("id", { count: "exact", head: true }).eq("seller_id", sid).eq("phone", bdPhone(String(body.phone)));
      if (!count) return json({ pathao: null });
      try { return json({ pathao: await pathao(pk(), st.pathao_mode, sid).success(String(body.phone)) }); } catch { return json({ pathao: null }); }
    }

    const { data: o } = await admin.from("orders").select("*, products(weight_kg)").eq("id", body.order_id).eq("seller_id", sid).maybeSingle();
    if (!o) return json({ error: "Order not found." }, 404);

    if (body.action === "book") {
      if (o.consignment_id) return json({ error: "This order was already sent to a courier." });
      if (["cancelled", "returned", "delivered"].includes(o.status)) return json({ error: `This order is ${o.status}.` });
      let consignment_id: string, tracking: string | null = null, cstatus: string;
      if (body.provider === "steadfast") {
        if (!sec?.steadfast_api_key || !sec?.steadfast_secret_key) return json({ error: "Add your Steadfast API key and secret in Settings first." });
        const b = await sfCall({ api_key: sec.steadfast_api_key, secret_key: sec.steadfast_secret_key }, "/create_order", { method: "POST", body: JSON.stringify({
          invoice: `SFP-${o.order_no}`, recipient_name: clean(o.customer_name, 100), recipient_phone: bdPhone(o.phone), recipient_address: clean(o.address, 490),
          cod_amount: Math.round(o.total), note: o.note ? clean(o.note, 480) : undefined, item_description: clean(`${o.product_name} x${o.quantity}`, 250) }) });
        const c = b.consignment as Record<string, unknown> | undefined;
        if (!c || c.consignment_id == null) throw new CourierError(firstMessage(b) ?? "Steadfast did not return a parcel number.");
        consignment_id = String(c.consignment_id); tracking = c.tracking_code ? String(c.tracking_code) : null; cstatus = String(c.status ?? "in_review");
      } else if (body.provider === "pathao") {
        if (!hasPathao) return json({ error: "Add your Pathao keys in Settings first." });
        if (!st.pathao_store_id) return json({ error: "Choose your Pathao pickup store in Settings first." });
        let address = clean(o.address, 220); if (address.length < 10) address = `${address}, Bangladesh`;
        const r = await pathao(pk(), st.pathao_mode, sid).create({
          store_id: Number(st.pathao_store_id), merchant_order_id: `SFP-${o.order_no}`, recipient_name: clean(o.customer_name, 100).padEnd(3, "."),
          recipient_phone: bdPhone(o.phone), recipient_address: address, delivery_type: 48, item_type: 2, item_quantity: o.quantity,
          item_weight: Math.min(10, Math.max(0.5, Number(o.products?.weight_kg ?? 0.5) * o.quantity)), amount_to_collect: Math.round(o.total),
          item_description: clean(`${o.product_name} x${o.quantity}`, 250), special_instruction: o.note ? clean(o.note, 250) : undefined });
        consignment_id = r.consignment_id; cstatus = r.status;
      } else return json({ error: "Choose Steadfast or Pathao." });
      const { data: upd } = await admin.from("orders").update({ courier: body.provider, consignment_id, tracking_code: tracking, courier_status: cstatus, status: "shipped", updated_at: new Date().toISOString() }).eq("id", o.id).select().single();
      return json({ order: upd });
    }

    if (body.action === "status") {
      if (!o.consignment_id) return json({ error: "Not sent to a courier yet." });
      let s: string;
      if (o.courier === "steadfast") {
        if (!sec?.steadfast_api_key) return json({ error: "Steadfast keys are missing." });
        const b = await sfCall({ api_key: sec.steadfast_api_key, secret_key: sec.steadfast_secret_key }, `/status_by_cid/${encodeURIComponent(o.consignment_id)}`);
        s = String(b.delivery_status ?? "unknown");
      } else {
        if (!hasPathao) return json({ error: "Pathao keys are missing." });
        s = await pathao(pk(), st.pathao_mode, sid).status(o.consignment_id);
      }
      const norm = s.toLowerCase().replace(/[\s-]+/g, "_");
      const patch: Record<string, unknown> = { courier_status: s, updated_at: new Date().toISOString() };
      const mapped = toOrderStatus(norm) ?? (norm.includes("delivered") ? "delivered" : norm.includes("cancel") ? "cancelled" : norm.includes("return") ? "returned" : undefined);
      if (mapped) patch.status = mapped;
      const { data: upd } = await admin.from("orders").update(patch).eq("id", o.id).select().single();
      return json({ order: upd });
    }
    return json({ error: "Unknown action." }, 400);
  } catch (e) {
    return json({ error: e instanceof CourierError ? e.message : "Something went wrong with the courier. Please try again." }, e instanceof CourierError ? 200 : 500);
  }
});
