// Facebook Conversions API: sends the Purchase event from our server, with the same event_id
// as the browser Pixel, so Facebook counts it once. Public (called right after an order).
import { createClient } from "jsr:@supabase/supabase-js@2";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const APP_URL = (Deno.env.get("APP_URL") ?? "https://landing-page-01-eav.pages.dev").replace(/\/+$/, "");

async function sha256(v: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(v.trim().toLowerCase()));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const { order_id } = await req.json().catch(() => ({}));
    if (typeof order_id !== "string" || !/^[0-9a-f-]{36}$/.test(order_id)) return json({ ok: false }, 400);
    // Only fresh orders, only once
    const since = new Date(Date.now() - 15 * 60e3).toISOString();
    const { data: o } = await admin.from("orders").select("*, pages(slug)").eq("id", order_id).eq("capi_sent", false).gte("created_at", since).maybeSingle();
    if (!o) return json({ ok: false, reason: "not_found_or_sent" });
    const [{ data: st }, { data: sec }] = await Promise.all([
      admin.from("seller_settings").select("pixel_id").eq("seller_id", o.seller_id).single(),
      admin.from("seller_secrets").select("capi_token").eq("seller_id", o.seller_id).maybeSingle(),
    ]);
    if (!st?.pixel_id || !sec?.capi_token) return json({ ok: false, reason: "not_configured" });
    // claim it first so two calls can't both send
    const { data: claimed } = await admin.from("orders").update({ capi_sent: true }).eq("id", o.id).eq("capi_sent", false).select("id");
    if (!claimed?.length) return json({ ok: false, reason: "already_sent" });

    const names = String(o.customer_name).trim().split(/\s+/);
    const user_data: Record<string, unknown> = {
      ph: [await sha256("88" + o.phone)], country: [await sha256("bd")],
      fn: [await sha256(names[0] ?? "")], ...(names.length > 1 ? { ln: [await sha256(names[names.length - 1])] } : {}),
      external_id: [await sha256(o.phone)],
    };
    if (o.client_ip) user_data.client_ip_address = o.client_ip;
    if (o.user_agent) user_data.client_user_agent = o.user_agent;
    if (o.fbp) user_data.fbp = o.fbp;
    if (o.fbc) user_data.fbc = o.fbc;
    const payload = { data: [{
      event_name: "Purchase", event_time: Math.floor(new Date(o.created_at).getTime() / 1000), event_id: o.event_id ?? `order_${o.order_no}`,
      action_source: "website", event_source_url: o.pages?.slug ? `${APP_URL}/p/${o.pages.slug}` : APP_URL, user_data,
      custom_data: { currency: "BDT", value: o.total, content_ids: [o.product_id], content_type: "product", num_items: o.quantity, order_id: String(o.order_no) },
    }] };
    const res = await fetch(`https://graph.facebook.com/v21.0/${st.pixel_id}/events?access_token=${encodeURIComponent(sec.capi_token)}`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload), signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) {
      await admin.from("orders").update({ capi_sent: false }).eq("id", o.id); // allow a retry
      return json({ ok: false, reason: "facebook_error", status: res.status });
    }
    return json({ ok: true });
  } catch {
    return json({ ok: false }, 500);
  }
});
