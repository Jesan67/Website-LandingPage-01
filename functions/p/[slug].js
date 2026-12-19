// Cloudflare Pages Function for /p/<slug>
// Facebook, WhatsApp and Messenger don't run JavaScript, so we add the product's name, photo and price
// to the page's <head> here. Customers then get the normal app (app.html) as before.
const SUPABASE_URL = "https://babszbsxmslzawccyhkw.supabase.co";
const SUPABASE_KEY = "sb_publishable_4TF6vHMyWXDTFxnU99uhgg_CjIOHg6q"; // public key, safe to ship

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const bn = (n) => String(Math.round(n)).replace(/[0-9]/g, (d) => "০১২৩৪৫৬৭৮৯"[d]);

export async function onRequestGet({ request, env, params }) {
  const url = new URL(request.url);
  const page = await env.ASSETS.fetch(new URL("/app", url));   // the app shell (app.html)
  if (!page.ok) return page;

  let meta = null;
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/get_page_meta`, {
      method: "POST",
      headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ p_slug: String(params.slug || "").slice(0, 80) }),
      cf: { cacheTtl: 60 },
    });
    if (r.ok) meta = await r.json();
  } catch { /* fall back to the plain app page */ }
  if (!meta) return page;

  const price = meta.price != null ? `৳${bn(meta.price)}` : "";
  const was = meta.compare_price && meta.compare_price > meta.price ? ` (আগে ৳${bn(meta.compare_price)})` : "";
  const title = meta.title + (price ? ` — ${price}` : "");
  const desc = `${meta.description || ""}${price ? ` · দাম ${price}${was}` : ""} · ক্যাশ অন ডেলিভারি`;
  const image = meta.image || `${url.origin}/og-image.png?v=2`;
  const canonical = `${url.origin}${url.pathname}`;
  const tags = `
<meta name="description" content="${esc(desc)}">
<meta property="og:type" content="product">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${esc(image)}">
<meta property="og:url" content="${esc(canonical)}">
<meta name="twitter:card" content="summary_large_image">
<link rel="canonical" href="${esc(canonical)}">`;

  const out = new HTMLRewriter()
    .on("title", { element(el) { el.setInnerContent(title); } })
    .on("head", { element(el) { el.append(tags, { html: true }); } })
    .transform(page);
  const res = new Response(out.body, out);
  res.headers.set("Cache-Control", "public, max-age=60");
  return res;
}
