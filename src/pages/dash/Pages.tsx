import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Check, Copy, ExternalLink, EyeOff, FileStack, Globe, Lock, Pencil, Plus, Trash2 } from "lucide-react";
import { friendlyError, me, supabase } from "../../lib/supabase";
import { useAuth } from "../../lib/auth";
import type { Page, Product } from "../../lib/types";
import { TEMPLATES, type Template } from "../../builder/templates";
import { PageView } from "../../builder/render";
import { Alert, Empty, Field, Modal, PageHeader, PageLoader } from "../../components/ui";
import { dateOnly, slugify } from "../../lib/format";

function TemplateThumb({ t }: { t: Template }) {
  const sections = t.build().slice(0, 3);
  return (
    <div className="pointer-events-none h-52 overflow-hidden rounded-t-2xl">
      <div className="origin-top-left scale-[.42]" style={{ width: "238%" }}>
        <PageView mode="preview" page={{ id: "t-" + t.id, slug: "", title: t.name, theme: t.theme, sections,
          product: { id: "x", name: "Your product", price: 99, compare_price: 510, image_url: null },
          settings: { pixel_id: null, whatsapp: null, delivery_inside: 60, delivery_outside: 120, inside_label: "", outside_label: "" } }} />
      </div>
    </div>
  );
}

export default function Pages() {
  const { session, profile } = useAuth();
  const paid = !!profile?.paid_until && new Date(profile.paid_until).getTime() > Date.now();
  const limit = profile?.is_admin ? 1000 : paid ? 5 : 1;
  const [limitOpen, setLimitOpen] = useState(false);
  const [delLocked, setDelLocked] = useState(false);
  const canDelete = !!profile?.is_admin || paid;
  const nav = useNavigate();
  const [pages, setPages] = useState<(Page & { orders?: number })[] | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [creating, setCreating] = useState(false);
  const [tpl, setTpl] = useState<Template | null>(null);
  const [f, setF] = useState({ title: "", slug: "", product_id: "" });
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false); const [copied, setCopied] = useState("");

  const load = async () => {
    const [p, pr, o] = await Promise.all([
      supabase.from("pages").select("*").eq("seller_id", me.id).order("updated_at", { ascending: false }),
      supabase.from("products").select("*").eq("seller_id", me.id).eq("active", true).order("created_at", { ascending: false }),
      supabase.from("orders").select("page_id").eq("seller_id", me.id),
    ]);
    const counts: Record<string, number> = {};
    (o.data ?? []).forEach((r: { page_id: string | null }) => { if (r.page_id) counts[r.page_id] = (counts[r.page_id] ?? 0) + 1; });
    setPages(((p.data as Page[]) ?? []).map((x) => ({ ...x, orders: counts[x.id] ?? 0 })));
    setProducts((pr.data as Product[]) ?? []);
  };
  useEffect(() => { load(); }, []);

  const create = async () => {
    if (!tpl) return;
    setErr("");
    const slug = slugify(f.slug || f.title);
    if (!f.title.trim()) return setErr("Give your page a name.");
    if (slug.length < 3) return setErr("The page link needs at least 3 letters or numbers (English).");
    setBusy(true);
    const { data, error } = await supabase.from("pages").insert({
      seller_id: session!.user.id, title: f.title.trim(), slug, template: tpl.id, theme: tpl.theme, sections: tpl.build(),
      product_id: f.product_id || null,
    }).select("id").single();
    setBusy(false);
    if (error) { if (/page_limit/.test(error.message)) { setCreating(false); setLimitOpen(true); load(); return; } return setErr(friendlyError(error)); }
    nav(`/app/pages/${data.id}`);
  };
  const atLimit = (pages?.length ?? 0) >= limit;
  const startNew = () => {
    if (atLimit) return setLimitOpen(true);
    setCreating(true); setTpl(null); setF({ title: "", slug: "", product_id: products[0]?.id ?? "" });
  };
  const duplicate = async (p: Page) => {
    if (atLimit) return setLimitOpen(true);
    const { error } = await supabase.from("pages").insert({
      seller_id: p.seller_id, title: p.title + " (copy)", slug: (p.slug + "-" + Math.random().toString(36).slice(2, 6)).slice(0, 60),
      template: p.template, theme: p.theme, sections: p.sections, product_id: p.product_id, published: false,
    });
    if (error) { if (/page_limit/.test(error.message)) setLimitOpen(true); else alert(friendlyError(error)); } else load();
  };
  const remove = async (p: Page) => {
    if (!canDelete) return setDelLocked(true);
    if (!confirm(`Delete "${p.title}"? Its link will stop working. Orders stay saved.`)) return;
    const { error } = await supabase.from("pages").delete().eq("id", p.id);
    if (error) { if (/delete_needs_plan/.test(error.message)) setDelLocked(true); else alert(friendlyError(error)); }
    load();
  };
  const togglePublish = async (p: Page) => {
    if (p.published && !confirm(`Unpublish "${p.title}"? Customers will see "not available" until you publish it again.`)) return;
    const { error } = await supabase.from("pages").update({ published: !p.published }).eq("id", p.id);
    if (error) alert(friendlyError(error)); else load();
  };

  if (!pages) return <PageLoader />;
  return (
    <>
      <PageHeader title="Landing pages" text="One page per product. Share the link in your Facebook ads and posts."
        actions={<button className="btn-primary" onClick={startNew}>{atLimit ? <Lock className="h-4 w-4" /> : <Plus className="h-4 w-4" />}New page</button>} />
      {limit < 1000 && (
        <div className={"mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm " + (atLimit && !paid ? "border-wine-700/20 bg-tile" : "border-line bg-white")}>
          <span><b>{pages.length} of {limit}</b> landing {limit === 1 ? "page" : "pages"} used{paid ? " on your plan." : " on the free trial."}
            {!paid && <span className="text-mut"> Pay for the plan to make up to 5 product pages.</span>}</span>
          {!paid && <Link to="/app/billing" className="btn-primary btn-sm">Upgrade · ৳500/month</Link>}
        </div>
      )}
      {!pages.length ? (
        <Empty icon={<FileStack />} title="No pages yet" text="Pick a template, add your product photos and text, then publish. It takes about 10 minutes."
          action={<button className="btn-primary" onClick={startNew}><Plus className="h-4 w-4" />Create your first page</button>} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {pages.map((p) => {
            const url = `${location.origin}/p/${p.slug}`;
            const conv = p.views ? ((p.orders! / p.views) * 100).toFixed(1) : "0";
            return (
              <div key={p.id} className="card flex flex-col p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0"><p className="truncate font-semibold">{p.title}</p><p className="truncate text-xs text-ink/50">/p/{p.slug}</p></div>
                  <span className={"chip " + (p.published ? "bg-emerald-100 text-emerald-800" : "bg-gray-100 text-gray-600")}>{p.published ? "Published" : "Unpublished"}</span>
                </div>
                <div className="my-4 grid grid-cols-3 rounded-xl bg-cream py-2.5 text-center">
                  <div><b className="block text-lg font-bold tracking-tight">{p.views}</b><span className="text-[11px] text-ink/55">Views</span></div>
                  <div><b className="block text-lg font-bold tracking-tight">{p.orders}</b><span className="text-[11px] text-ink/55">Orders</span></div>
                  <div><b className="block text-lg font-bold tracking-tight">{conv}%</b><span className="text-[11px] text-ink/55">Converted</span></div>
                </div>
                <p className="mb-3 text-xs text-ink/50">Edited {dateOnly(p.updated_at)} · {products.find((x) => x.id === p.product_id)?.name ?? "No product"}</p>
                <div className="mt-auto flex flex-wrap gap-1.5">
                  <Link to={`/app/pages/${p.id}`} className="btn-primary btn-sm"><Pencil className="h-3.5 w-3.5" />Edit</Link>
                  {p.published && <a href={url} target="_blank" rel="noopener" className="btn-ghost btn-sm"><ExternalLink className="h-3.5 w-3.5" />Open</a>}
                  <button className="btn-ghost btn-sm" onClick={() => { navigator.clipboard.writeText(url); setCopied(p.id); setTimeout(() => setCopied(""), 1500); }}>
                    {copied === p.id ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}Link</button>
                  {p.published
                    ? <button className="btn-ghost btn-sm" onClick={() => togglePublish(p)}><EyeOff className="h-3.5 w-3.5" />Unpublish</button>
                    : <button className="btn-ghost btn-sm" onClick={() => togglePublish(p)}><Globe className="h-3.5 w-3.5" />Publish</button>}
                  <button className="btn-ghost btn-sm" onClick={() => duplicate(p)}>Duplicate</button>
                  <button className={"btn-sm ml-auto " + (canDelete ? "btn-danger" : "btn-ghost text-ink/40")} onClick={() => remove(p)}
                    aria-label="Delete" title={canDelete ? "Delete" : "Deleting pages is available on the paid plan"}>
                    {canDelete ? <Trash2 className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}</button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal open={creating} onClose={() => setCreating(false)} title={tpl ? `New page · ${tpl.name}` : "Choose a template"} wide>
        {!tpl ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {TEMPLATES.map((t) => (
              <button key={t.id} onClick={() => setTpl(t)} className="group overflow-hidden rounded-2xl border border-line text-left transition hover:-translate-y-0.5 hover:border-wine-600 hover:shadow-wine">
                <TemplateThumb t={t} />
                <div className="border-t border-line p-3.5">
                  <p className="font-semibold">{t.name}</p>
                  <p className="mt-0.5 text-[11px] font-bold uppercase tracking-wider text-wine-600">{t.category}</p>
                  <p className="mt-1 text-xs text-ink/60">{t.description}</p>
                </div>
              </button>
            ))}
          </div>
        ) : (
          <div className="mx-auto max-w-md space-y-4">
            <Field label="Page name" hint="Only you see this. e.g. Aloe Vera Gel – December offer">
              <input className="input" autoFocus value={f.title} onChange={(e) => setF({ ...f, title: e.target.value, slug: f.slug || "" })} />
            </Field>
            <Field label="Page link (short English words)" hint={`Your page will be at ${location.origin}/p/${slugify(f.slug || f.title) || "your-link"} — don't paste your Facebook link here.`}>
              <input className="input" placeholder={slugify(f.title) || "aloe-vera-gel"} value={f.slug} onChange={(e) => setF({ ...f, slug: e.target.value })} />
            </Field>
            <Field label="Product">
              <select className="input" value={f.product_id} onChange={(e) => setF({ ...f, product_id: e.target.value })}>
                <option value="">— Choose later —</option>
                {products.map((p) => <option key={p.id} value={p.id}>{p.name} · ৳{p.price}</option>)}
              </select>
            </Field>
            {!products.length && <Alert kind="info">You have no products yet. You can still create the page, then <Link to="/app/products" className="font-semibold underline">add a product</Link>.</Alert>}
            {err && <Alert>{err}</Alert>}
            <div className="flex justify-between gap-2">
              <button className="btn-ghost" onClick={() => setTpl(null)}>Back</button>
              <button className="btn-primary" disabled={busy} onClick={create}>{busy ? "Creating…" : "Create & open editor"}</button>
            </div>
          </div>
        )}
      </Modal>
      <Modal open={limitOpen} onClose={() => setLimitOpen(false)} title={paid ? "Page limit reached" : "Pay to add more products"}>
        <div className="space-y-4">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-tile text-wine-700"><Lock className="h-6 w-6" /></div>
          {paid ? (
            <p className="text-center text-mut">Your plan includes up to <b className="text-ink">5 landing pages</b>. Delete a page you don't use, then you can add a new one.</p>
          ) : (<>
            <p className="text-center text-mut">The free trial includes <b className="text-ink">1 landing page</b>. Pay for the plan to add more products and make up to <b className="text-ink">5 landing pages</b>.</p>
            <p className="text-center font-bn text-sm text-mut">ফ্রি ট্রায়ালে ১টি ল্যান্ডিং পেজ বানানো যায়। আরও প্রোডাক্ট যোগ করতে প্ল্যানটি কিনুন — তারপর ৫টি পর্যন্ত পেজ বানাতে পারবেন।</p>
          </>)}
          <div className="flex flex-wrap justify-center gap-2">
            {!paid && <Link to="/app/billing" className="btn-primary">Pay ৳500/month by bKash</Link>}
            <button className="btn-ghost" onClick={() => setLimitOpen(false)}>Not now</button>
          </div>
        </div>
      </Modal>
      <Modal open={delLocked} onClose={() => setDelLocked(false)} title="You can't delete this page on the free trial">
        <div className="space-y-4">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-tile text-wine-700"><Lock className="h-6 w-6" /></div>
          <p className="text-center text-mut">On the free trial you can <b className="text-ink">edit</b> your landing page as much as you like: change the product, photos, text and link. Deleting pages is available after you pay for the plan.</p>
          <p className="text-center font-bn text-sm text-mut">ফ্রি ট্রায়ালে পেজ ডিলিট করা যায় না, তবে যত খুশি এডিট করতে পারবেন। প্ল্যান কিনলে পেজ ডিলিট করতে পারবেন এবং ৫টি পর্যন্ত পেজ বানাতে পারবেন।</p>
          <div className="flex flex-wrap justify-center gap-2">
            <Link to="/app/billing" className="btn-primary">Pay ৳500/month by bKash</Link>
            <button className="btn-ghost" onClick={() => setDelLocked(false)}>OK</button>
          </div>
        </div>
      </Modal>
    </>
  );
}
