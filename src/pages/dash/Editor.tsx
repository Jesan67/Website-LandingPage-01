import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowDown, ArrowLeft, ArrowUp, ChevronLeft, Copy, ExternalLink, Eye, EyeOff, Globe, GripVertical, ImagePlus, Monitor, Plus, Smartphone, Trash2, X,
} from "lucide-react";
import { friendlyError, me, supabase } from "../../lib/supabase";
import { useAuth } from "../../lib/auth";
import type { Page, Product, PublicPage, Section } from "../../lib/types";
import { SECTIONS, SECTION_MAP, ensureOrderForm, newSection, type FieldDef } from "../../builder/sections";
import { PageView } from "../../builder/render";
import { ImagePickerModal } from "../../components/ImageLibrary";
import { Alert, Field, Modal, PageLoader, Toggle } from "../../components/ui";
import { slugify, uid } from "../../lib/format";

function FieldInput({ def, value, onChange }: { def: FieldDef; value: any; onChange: (v: any) => void }) {
  const [picker, setPicker] = useState(false);
  switch (def.type) {
    case "textarea": return <textarea className="input min-h-[84px] font-bn" value={value ?? ""} onChange={(e) => onChange(e.target.value)} />;
    case "number": return <input className="input" type="number" value={value ?? 0} onChange={(e) => onChange(Number(e.target.value))} />;
    case "color": return <input type="color" className="h-10 w-full rounded-xl border border-line" value={value || "#8a1a35"} onChange={(e) => onChange(e.target.value)} />;
    case "bool": return <Toggle checked={!!value} onChange={onChange} />;
    case "select": return <select className="input" value={value ?? ""} onChange={(e) => onChange(e.target.value)}>{def.options!.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>;
    case "image": return (
      <div className="flex items-center gap-3">
        <button type="button" onClick={() => setPicker(true)} className="grid h-16 w-16 flex-none place-items-center overflow-hidden rounded-xl border border-dashed border-line bg-cream hover:border-wine-600">
          {value ? <img src={value} alt="" className="h-full w-full object-cover" /> : <ImagePlus className="h-5 w-5 text-ink/40" />}
        </button>
        <div className="flex flex-col gap-1 text-xs">
          <button type="button" className="font-semibold text-wine-600 hover:underline" onClick={() => setPicker(true)}>{value ? "Change" : "Choose image"}</button>
          {value && <button type="button" className="text-left text-ink/55 hover:text-red-600" onClick={() => onChange("")}>Remove</button>}
        </div>
        <ImagePickerModal open={picker} onClose={() => setPicker(false)} onPick={onChange} />
      </div>
    );
    case "list": {
      const items: Record<string, unknown>[] = Array.isArray(value) ? value : [];
      const setItem = (i: number, k: string, v: unknown) => onChange(items.map((it, j) => (j === i ? { ...it, [k]: v } : it)));
      const move = (i: number, d: number) => { const n = [...items]; const [x] = n.splice(i, 1); n.splice(i + d, 0, x); onChange(n); };
      return (
        <div className="space-y-2.5">
          {items.map((it, i) => (
            <div key={i} className="rounded-xl border border-line bg-cream/60 p-3">
              <div className="mb-2 flex items-center justify-between text-xs font-semibold text-ink/60">
                <span>{def.itemLabel} {i + 1}</span>
                <span className="flex gap-1">
                  <button type="button" disabled={i === 0} onClick={() => move(i, -1)} className="rounded p-1 hover:bg-white disabled:opacity-30"><ArrowUp className="h-3.5 w-3.5" /></button>
                  <button type="button" disabled={i === items.length - 1} onClick={() => move(i, 1)} className="rounded p-1 hover:bg-white disabled:opacity-30"><ArrowDown className="h-3.5 w-3.5" /></button>
                  <button type="button" onClick={() => onChange(items.filter((_, j) => j !== i))} className="rounded p-1 text-red-600 hover:bg-white"><X className="h-3.5 w-3.5" /></button>
                </span>
              </div>
              <div className="space-y-2.5">
                {def.fields!.map((sf) => <div key={sf.key}><span className="mb-1 block text-xs font-medium text-ink/70">{sf.label}</span>
                  <FieldInput def={sf} value={it[sf.key]} onChange={(v) => setItem(i, sf.key, v)} /></div>)}
              </div>
            </div>
          ))}
          <button type="button" className="btn-ghost btn-sm w-full" onClick={() => onChange([...items, structuredClone(def.newItem ?? {})])}><Plus className="h-3.5 w-3.5" /> Add {def.itemLabel?.toLowerCase()}</button>
        </div>
      );
    }
    default: return <input className="input font-bn" value={value ?? ""} onChange={(e) => onChange(e.target.value)} />;
  }
}

export default function Editor() {
  const { id } = useParams();
  const { settings } = useAuth();
  const [mobilePreview, setMobilePreview] = useState(false);
  const [page, setPage] = useState<Page | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [tab, setTab] = useState<"sections" | "page">("sections");
  const [device, setDevice] = useState<"mobile" | "desktop">("mobile");
  const [adding, setAdding] = useState(false);
  const [status, setStatus] = useState<"saved" | "dirty" | "saving" | "error">("saved");
  const [err, setErr] = useState("");
  const [drag, setDrag] = useState<number | null>(null);
  const timer = useRef<number>();
  const latest = useRef<Page | null>(null);

  useEffect(() => {
    (async () => {
      const [p, pr] = await Promise.all([
        supabase.from("pages").select("*").eq("id", id!).eq("seller_id", me.id).maybeSingle(),
        supabase.from("products").select("*").eq("seller_id", me.id).order("created_at", { ascending: false }),
      ]);
      setPage(p.data as Page); latest.current = p.data as Page; setProducts((pr.data as Product[]) ?? []);
    })();
  }, [id]);

  const save = useCallback(async () => {
    const p = latest.current; if (!p) return;
    setStatus("saving");
    const { error } = await supabase.from("pages").update({
      title: p.title, slug: p.slug, product_id: p.product_id, theme: p.theme, sections: p.sections, published: p.published,
    }).eq("id", p.id);
    if (error) { setStatus("error"); setErr(friendlyError(error)); } else { setStatus("saved"); setErr(""); }
  }, []);

  const setPublished = async (v: boolean) => {
    const cur = latest.current; if (!cur) return;
    if (!v && !confirm("Unpublish this page? Customers will see \"not available\" until you publish it again.")) return;
    const next = { ...cur, published: v }; latest.current = next; setPage(next);
    window.clearTimeout(timer.current);
    await save();
  };
  const change = (fn: (p: Page) => Page) => {
    setPage((prev) => {
      if (!prev) return prev;
      const next = fn(prev); latest.current = next; return next;
    });
    setStatus("dirty");
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(save, 1200);
  };
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (status === "dirty" || status === "saving") { e.preventDefault(); } };
    window.addEventListener("beforeunload", warn); return () => window.removeEventListener("beforeunload", warn);
  }, [status]);

  const setSections = (fn: (s: Section[]) => Section[]) => change((p) => ({ ...p, sections: fn(p.sections) }));
  const product = products.find((x) => x.id === page?.product_id) ?? null;
  const preview: PublicPage | null = useMemo(() => page && ({
    id: page.id, slug: page.slug, title: page.title, theme: page.theme, sections: ensureOrderForm(page.sections),
    product: product && { id: product.id, name: product.name, price: product.price, compare_price: product.compare_price, image_url: product.image_url },
    settings: {
      pixel_id: null, whatsapp: settings?.whatsapp ?? null,
      delivery_inside: settings?.delivery_inside ?? 60, delivery_outside: settings?.delivery_outside ?? 120,
      inside_label: settings?.inside_label ?? "ঢাকার ভিতরে", outside_label: settings?.outside_label ?? "ঢাকার বাইরে",
    },
  }), [page, product, settings]);

  if (!page || !preview) return <PageLoader />;
  const sel = page.sections.find((s) => s.id === selected) ?? null;
  const selDef = sel ? SECTION_MAP[sel.type] : null;
  const liveUrl = `${location.origin}/p/${page.slug}`;

  const addSection = (type: string) => {
    const s = newSection(type);
    setSections((list) => {
      const formAt = list.findIndex((x) => x.type === "order_form");
      if (type === "order_form" && formAt >= 0) return list;
      const at = selected ? list.findIndex((x) => x.id === selected) + 1 : formAt >= 0 ? formAt : list.length;
      const n = [...list]; n.splice(at, 0, s); return n;
    });
    setSelected(s.id); setAdding(false);
  };
  const moveTo = (from: number, to: number) => setSections((l) => { const n = [...l]; const [x] = n.splice(from, 1); n.splice(to, 0, x); return n; });

  return (
    <div className="flex h-[calc(100vh-4rem)] flex-col">
      {/* top bar */}
      <div className="flex flex-wrap items-center gap-2 border-b border-line bg-white px-3 py-2">
        <Link to="/app/pages" className="btn-ghost btn-sm"><ArrowLeft className="h-4 w-4" />Pages</Link>
        <input className="min-w-0 flex-1 rounded-lg px-2 py-1.5 font-semibold outline-none hover:bg-cream focus:bg-cream" value={page.title}
          onChange={(e) => change((p) => ({ ...p, title: e.target.value.slice(0, 150) }))} aria-label="Page title" />
        <span className={"text-xs font-medium " + (status === "error" ? "text-red-600" : "text-ink/50")}>
          {{ saved: "All changes saved", dirty: "Unsaved…", saving: "Saving…", error: "Not saved" }[status]}
        </span>
        <div className="hidden rounded-full border border-line p-0.5 sm:flex">
          {(["mobile", "desktop"] as const).map((d) => (
            <button key={d} onClick={() => setDevice(d)} className={"rounded-full p-1.5 " + (device === d ? "bg-wine-600 text-white" : "text-ink/60")} aria-label={d}>
              {d === "mobile" ? <Smartphone className="h-4 w-4" /> : <Monitor className="h-4 w-4" />}</button>))}
        </div>
        <button onClick={() => setMobilePreview(!mobilePreview)} className="btn-ghost btn-sm md:hidden">{mobilePreview ? "Edit" : "Preview"}</button>
        {page.published ? (<>
          <span className="chip bg-emerald-100 text-emerald-800"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />Published</span>
          <a href={liveUrl} target="_blank" rel="noopener" className="btn-ghost btn-sm"><ExternalLink className="h-3.5 w-3.5" />View</a>
          <button className="btn-ghost btn-sm" onClick={() => setPublished(false)} disabled={status === "saving"}><EyeOff className="h-3.5 w-3.5" />Unpublish</button>
        </>) : (<>
          <span className="chip bg-gray-100 text-gray-600">Unpublished</span>
          <button className="btn-primary btn-sm" onClick={() => setPublished(true)} disabled={status === "saving"}><Globe className="h-3.5 w-3.5" />Publish</button>
        </>)}
      </div>
      {err && <div className="px-3 pt-2"><Alert>{err}</Alert></div>}
      {page.published && !product && <div className="px-3 pt-2"><Alert kind="warn">This page is published but has no product, so customers can't order. Pick one under <b>Page settings</b>.</Alert></div>}

      <div className="flex min-h-0 flex-1">
        {/* left panel */}
        <aside className={"w-full flex-none flex-col border-r border-line bg-white md:flex md:max-w-[340px] " + (mobilePreview ? "hidden" : "flex")}>
          {sel && selDef ? (
            <>
              <div className="flex items-center gap-2 border-b border-line px-3 py-3">
                <button className="rounded-lg p-1 hover:bg-cream" onClick={() => setSelected(null)} aria-label="Back"><ChevronLeft className="h-5 w-5" /></button>
                <span className="text-lg">{selDef.emoji}</span><b className="flex-1">{selDef.name}</b>
              </div>
              <div className="flex-1 space-y-4 overflow-y-auto p-4 scrollbar-thin">
                {selDef.fields.map((fd) => (
                  <div key={fd.key}>
                    <span className="label">{fd.label}</span>
                    <FieldInput def={fd} value={sel.data[fd.key]} onChange={(v) => setSections((l) => l.map((s) => (s.id === sel.id ? { ...s, data: { ...s.data, [fd.key]: v } } : s)))} />
                    {fd.hint && <span className="mt-1 block text-xs text-ink/50">{fd.hint}</span>}
                  </div>
                ))}
                {sel.type === "order_form" && <Alert kind="info">Price, delivery charges and area names come from your product and <Link to="/app/settings" className="font-semibold underline">Settings</Link>.</Alert>}
              </div>
            </>
          ) : (
            <>
              <div className="grid grid-cols-2 border-b border-line text-sm font-semibold">
                {(["sections", "page"] as const).map((t) => <button key={t} onClick={() => setTab(t)} className={"py-3 " + (tab === t ? "border-b-2 border-wine-600 text-wine-700" : "text-ink/50")}>{t === "sections" ? "Sections" : "Page settings"}</button>)}
              </div>
              {tab === "sections" ? (
                <div className="flex-1 overflow-y-auto p-3 scrollbar-thin">
                  <ul className="space-y-1.5">
                    {page.sections.map((s, i) => {
                      const def = SECTION_MAP[s.type];
                      return (
                        <li key={s.id} draggable onDragStart={() => setDrag(i)} onDragOver={(e) => e.preventDefault()} onDrop={() => { if (drag !== null && drag !== i) moveTo(drag, i); setDrag(null); }}
                          className={"group flex items-center gap-2 rounded-xl border px-2 py-2 text-sm transition " + (s.hidden ? "border-dashed border-line bg-cream/50 text-ink/45" : "border-line bg-white hover:border-wine-500")}>
                          <GripVertical className="h-4 w-4 flex-none cursor-grab text-ink/30" />
                          <button className="flex min-w-0 flex-1 items-center gap-2 text-left" onClick={() => setSelected(s.id)}>
                            <span>{def?.emoji}</span><span className="truncate font-medium">{def?.name ?? s.type}</span>
                          </button>
                          <span className="flex opacity-60 group-hover:opacity-100">
                            <button title="Move up" disabled={i === 0} onClick={() => moveTo(i, i - 1)} className="rounded p-1 hover:bg-cream disabled:opacity-20"><ArrowUp className="h-3.5 w-3.5" /></button>
                            <button title="Move down" disabled={i === page.sections.length - 1} onClick={() => moveTo(i, i + 1)} className="rounded p-1 hover:bg-cream disabled:opacity-20"><ArrowDown className="h-3.5 w-3.5" /></button>
                            <button title={s.hidden ? "Show" : "Hide"} onClick={() => setSections((l) => l.map((x) => (x.id === s.id ? { ...x, hidden: !x.hidden } : x)))} className="rounded p-1 hover:bg-cream">{s.hidden ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}</button>
                            {!def?.single && <button title="Duplicate" onClick={() => setSections((l) => { const n = [...l]; n.splice(i + 1, 0, { ...structuredClone(s), id: uid() }); return n; })} className="rounded p-1 hover:bg-cream"><Copy className="h-3.5 w-3.5" /></button>}
                            {s.type !== "order_form" && <button title="Delete" onClick={() => confirm("Delete this section?") && setSections((l) => l.filter((x) => x.id !== s.id))} className="rounded p-1 text-red-600 hover:bg-red-50"><Trash2 className="h-3.5 w-3.5" /></button>}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                  <button onClick={() => setAdding(true)} className="btn-primary mt-3 w-full"><Plus className="h-4 w-4" />Add section</button>
                  <p className="mt-3 text-center text-xs text-ink/45">Tip: click any part of the preview to edit it. Drag rows to reorder.</p>
                </div>
              ) : (
                <div className="flex-1 space-y-4 overflow-y-auto p-4 scrollbar-thin">
                  <Field label="Product" hint="Its price and photo are used in the page and order form.">
                    <select className="input" value={page.product_id ?? ""} onChange={(e) => change((p) => ({ ...p, product_id: e.target.value || null }))}>
                      <option value="">— Choose a product —</option>
                      {products.map((pr) => <option key={pr.id} value={pr.id}>{pr.name} · ৳{pr.price}</option>)}
                    </select>
                  </Field>
                  {!products.length && <Alert kind="info">No products yet. <Link to="/app/products" className="font-semibold underline">Add a product</Link> first.</Alert>}
                  <Field label="Page link (short English words)" hint={`${liveUrl} — e.g. aloe-gel or eid-panjabi`}>
                    <div className="flex items-center rounded-xl border-[1.5px] border-line bg-white pl-3 text-sm focus-within:border-wine-600">
                      <span className="text-ink/45">/p/</span>
                      <input className="w-full bg-transparent px-1 py-2.5 outline-none" value={page.slug} onChange={(e) => change((p) => ({ ...p, slug: slugify(e.target.value) || p.slug }))} />
                    </div>
                  </Field>
                  <div className="grid grid-cols-3 gap-3">
                    {([["primary", "Main"], ["accent", "Accent"], ["bg", "Background"]] as const).map(([k, l]) => (
                      <Field key={k} label={l}><input type="color" className="h-10 w-full cursor-pointer rounded-xl border border-line" value={page.theme[k]} onChange={(e) => change((p) => ({ ...p, theme: { ...p.theme, [k]: e.target.value } }))} /></Field>
                    ))}
                  </div>
                  <Field label="Font">
                    <select className="input" value={page.theme.font ?? "bn"} onChange={(e) => change((p) => ({ ...p, theme: { ...p.theme, font: e.target.value as "bn" } }))}>
                      <option value="bn">Bangla (Noto Sans Bengali)</option><option value="sans">Modern (Inter Tight)</option><option value="serif">Elegant (Instrument Serif)</option>
                    </select>
                  </Field>
                  <Toggle checked={!!page.theme.dark} onChange={(v) => change((p) => ({ ...p, theme: { ...p.theme, dark: v } }))} label="Dark page" />
                  <div className="flex flex-wrap gap-2 pt-2">
                    {[["#6b0f1e", "#e8c27a", "#faf9f7"], ["#16a34a", "#f5d06f", "#f6fbf6"], ["#2563eb", "#22d3ee", "#f5f8ff"], ["#b45309", "#fbbf24", "#fffaf0"], ["#db2777", "#f9a8d4", "#fff5f9"], ["#111827", "#f59e0b", "#ffffff"]].map((c) => (
                      <button key={c[0]} onClick={() => change((p) => ({ ...p, theme: { ...p.theme, primary: c[0], accent: c[1], bg: c[2], dark: false } }))}
                        className="flex overflow-hidden rounded-full border border-line" title="Use these colours">
                        {c.map((x) => <span key={x} className="h-6 w-5" style={{ background: x }} />)}</button>))}
                  </div>
                </div>
              )}
            </>
          )}
        </aside>

        {/* preview */}
        <div className={"min-w-0 flex-1 overflow-y-auto bg-[#e9e2de] p-4 scrollbar-thin " + (mobilePreview ? "block" : "max-md:hidden")}
          onClick={(e) => { const el = (e.target as HTMLElement).closest("[data-section]"); if (el) { setSelected(el.getAttribute("data-section")); } }}>
          <div className={"mx-auto overflow-hidden rounded-2xl bg-white shadow-xl transition-all " + (device === "mobile" ? "max-w-[400px]" : "max-w-[1000px]")}>
            <style>{`[data-section="${selected}"]{outline:3px solid #6b0f1e;outline-offset:-3px}[data-section]{cursor:pointer}[data-section]:hover{outline:2px dashed #a82545;outline-offset:-2px}`}</style>
            <PageView page={preview} mode="preview" />
          </div>
        </div>
      </div>

      <Modal open={adding} onClose={() => setAdding(false)} title="Add a section" wide>
        {["Header", "Content", "Media", "Sales", "Layout"].map((g) => (
          <div key={g} className="mb-5">
            <p className="mb-2 text-xs font-bold uppercase tracking-wider text-ink/50">{g}</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {SECTIONS.filter((s) => s.group === g).map((s) => {
                const blocked = s.single && page.sections.some((x) => x.type === s.type);
                return <button key={s.type} disabled={blocked} onClick={() => addSection(s.type)}
                  className="flex items-center gap-2.5 rounded-xl border border-line px-3 py-3 text-left text-sm font-medium transition hover:border-wine-600 hover:bg-wine-50 disabled:opacity-40">
                  <span className="text-xl">{s.emoji}</span>{s.name}</button>;
              })}
            </div>
          </div>
        ))}
      </Modal>
    </div>
  );
}
