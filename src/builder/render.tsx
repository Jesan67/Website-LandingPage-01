import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { CheckCircle2, ImageIcon, Minus, Phone, Plus, Star } from "lucide-react";
import type { PublicPage, Section, Theme } from "../lib/types";
import { bnDigits, bnTaka, uid } from "../lib/format";
import { friendlyError, supabase } from "../lib/supabase";
import { fbCookies, track } from "../lib/pixel";

export type RenderMode = "live" | "preview";
interface Ctx { page: PublicPage; mode: RenderMode }

const scrollToOrder = () => document.getElementById("order")?.scrollIntoView({ behavior: "smooth", block: "start" });

function themeVars(t: Theme): CSSProperties {
  const dark = !!t.dark;
  return {
    ["--p" as string]: t.primary, ["--a" as string]: t.accent, ["--bg" as string]: t.bg,
    ["--fg" as string]: dark ? "#e8edf5" : "#24121a", ["--muted" as string]: dark ? "#9aa6b8" : "#6f5a62",
    ["--card" as string]: dark ? "#141d2e" : "#ffffff", ["--line" as string]: dark ? "#24324a" : "#eadbd6",
    background: t.bg, color: dark ? "#e8edf5" : "#24121a",
    fontFamily: t.font === "serif" ? "'Instrument Serif', 'Noto Sans Bengali', serif" : t.font === "sans" ? "'Inter Tight', 'Noto Sans Bengali', sans-serif" : "'Noto Sans Bengali', 'Inter Tight', sans-serif",
  };
}

function Img({ src, alt = "", className = "", ratio = "aspect-[4/3]", small }: { src?: string; alt?: string; className?: string; ratio?: string; small?: boolean }) {
  if (src) return <img src={src} alt={alt} loading="lazy" className={"w-full object-cover " + className} />;
  return (
    <div className={`grid w-full place-items-center bg-[color-mix(in_srgb,var(--p)_10%,var(--card))] text-[var(--muted)] ${ratio} ${className}`}>
      {small ? <ImageIcon className="h-6 w-6 opacity-50" /> : <span className="flex flex-col items-center gap-1 text-xs"><ImageIcon className="h-7 w-7 opacity-60" />Add a photo</span>}
    </div>
  );
}

const Btn = ({ children, onClick, big }: { children: ReactNode; onClick?: () => void; big?: boolean }) => (
  <button type="button" onClick={onClick ?? scrollToOrder}
    className={"inline-flex items-center justify-center rounded-full font-bold text-white shadow-lg transition hover:brightness-110 active:scale-[.98] " + (big ? "px-8 py-4 text-lg" : "px-6 py-3 text-base")}
    style={{ background: "var(--p)", boxShadow: "0 12px 30px -12px var(--p)" }}>
    {children}
  </button>
);
const H2 = ({ children }: { children: ReactNode }) => children ? <h2 className="mb-5 text-center text-2xl font-bold leading-snug sm:text-[28px]">{children}</h2> : null;
const Wrap = ({ children, className = "" }: { children: ReactNode; className?: string }) => <section className={"mx-auto w-full max-w-[880px] px-4 py-8 sm:py-10 " + className}>{children}</section>;

function PriceTag({ page, size = "lg" }: { page: PublicPage; size?: "lg" | "md" }) {
  const p = page.product;
  if (!p) return null;
  const off = p.compare_price && p.compare_price > p.price ? Math.round((1 - p.price / p.compare_price) * 100) : 0;
  return (
    <div className="flex flex-wrap items-center justify-center gap-3">
      {off > 0 && <s className="text-lg opacity-60">{bnTaka(p.compare_price!)}</s>}
      <b className={size === "lg" ? "text-4xl" : "text-3xl"} style={{ color: "var(--p)" }}>{bnTaka(p.price)}</b>
      {off > 0 && <span className="rounded-full px-3 py-1 text-sm font-bold text-black" style={{ background: "var(--a)" }}>{bnDigits(off)}% ছাড়</span>}
    </div>
  );
}

function youTubeId(url: string) {
  const m = url.match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/);
  return m?.[1] ?? null;
}

function Countdown({ minutes, pageId }: { minutes: number; pageId: string }) {
  const end = useMemo(() => {
    const key = "sf_cd_" + pageId;
    try {
      const saved = Number(localStorage.getItem(key));
      if (saved > Date.now()) return saved;
      const e = Date.now() + Math.max(1, minutes) * 60e3; localStorage.setItem(key, String(e)); return e;
    } catch { return Date.now() + minutes * 60e3; }
  }, [minutes, pageId]);
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const left = Math.max(0, end - now);
  const parts = [Math.floor(left / 3600e3), Math.floor((left % 3600e3) / 60e3), Math.floor((left % 60e3) / 1e3)];
  return (
    <div className="flex justify-center gap-3">
      {parts.map((v, i) => (
        <div key={i} className="w-20 rounded-2xl py-3 text-center text-white" style={{ background: "var(--p)" }}>
          <b className="block text-3xl tabular-nums">{bnDigits(String(v).padStart(2, "0"))}</b>
          <span className="text-xs opacity-80">{["ঘণ্টা", "মিনিট", "সেকেন্ড"][i]}</span>
        </div>
      ))}
    </div>
  );
}

export function SectionView({ s, ctx }: { s: Section; ctx: Ctx }) {
  const d = s.data;
  const { page } = ctx;
  const productImg = page.product?.image_url ?? "";
  switch (s.type) {
    case "announcement": {
      const bg = d.style === "dark" ? "#111" : d.style === "accent" ? "var(--a)" : "var(--p)";
      return <div className="px-4 py-2.5 text-center text-sm font-semibold sm:text-base" style={{ background: bg, color: d.style === "accent" ? "#111" : "#fff" }}>{d.text}</div>;
    }
    case "hero": {
      const img = <Img src={d.image || productImg} alt={page.product?.name} className="rounded-2xl shadow-xl" ratio="aspect-square" />;
      const text = (
        <div className={d.layout === "split" ? "text-center md:text-left" : "text-center"}>
          {d.badge && <span className="mb-3 inline-block rounded-full px-3 py-1 text-sm font-semibold" style={{ background: "color-mix(in srgb, var(--p) 14%, transparent)", color: "var(--p)" }}>{d.badge}</span>}
          <h1 className="whitespace-pre-line text-[28px] font-extrabold leading-tight sm:text-4xl">{d.headline}</h1>
          {d.subheadline && <p className="mt-3 whitespace-pre-line text-lg" style={{ color: "var(--muted)" }}>{d.subheadline}</p>}
          {d.show_price && <div className={"mt-5 " + (d.layout === "split" ? "md:[&>div]:justify-start" : "")}><PriceTag page={page} /></div>}
          {d.cta_text && <div className="mt-6"><Btn big>{d.cta_text}</Btn></div>}
        </div>
      );
      if (d.layout === "split") return <Wrap><div className="grid items-center gap-8 md:grid-cols-2">{text}{img}</div></Wrap>;
      if (d.layout === "banner") return <><div className="mx-auto max-w-[880px]"><Img src={d.image || productImg} ratio="aspect-[16/9]" className="sm:rounded-b-3xl" /></div><Wrap>{text}</Wrap></>;
      return <Wrap><div className="space-y-6">{text}<div className="mx-auto max-w-md">{img}</div></div></Wrap>;
    }
    case "video": {
      const id = youTubeId(d.url || "");
      return <Wrap><H2>{d.heading}</H2>{id ? (
        <div className="aspect-video overflow-hidden rounded-2xl shadow-xl"><iframe className="h-full w-full" src={`https://www.youtube-nocookie.com/embed/${id}`} title={d.heading || "Video"} allow="accelerometer; encrypted-media; picture-in-picture" allowFullScreen /></div>
      ) : <Img ratio="aspect-video" className="rounded-2xl" />}</Wrap>;
    }
    case "image":
      return d.full ? <figure className="mx-auto max-w-[880px]"><Img src={d.url} />{d.caption && <figcaption className="px-4 pt-2 text-center text-sm" style={{ color: "var(--muted)" }}>{d.caption}</figcaption>}</figure>
        : <Wrap><figure><Img src={d.url} className="rounded-2xl" />{d.caption && <figcaption className="pt-2 text-center text-sm" style={{ color: "var(--muted)" }}>{d.caption}</figcaption>}</figure></Wrap>;
    case "gallery":
      return <Wrap><H2>{d.heading}</H2><div className={"grid gap-3 " + (d.columns === "3" ? "grid-cols-2 sm:grid-cols-3" : "grid-cols-2")}>
        {(d.images ?? []).map((im: { url: string }, i: number) => <Img key={i} src={im.url} className="rounded-xl" ratio="aspect-square" />)}</div></Wrap>;
    case "before_after":
      return <Wrap><H2>{d.heading}</H2><div className="grid grid-cols-2 gap-3">
        {[["আগে", d.before], ["পরে", d.after]].map(([l, src]) => (
          <div key={l} className="relative overflow-hidden rounded-2xl"><Img src={src} ratio="aspect-[3/4]" />
            <span className="absolute left-3 top-3 rounded-full px-3 py-1 text-sm font-bold text-white" style={{ background: l === "পরে" ? "var(--p)" : "#333" }}>{l}</span></div>))}
      </div></Wrap>;
    case "text":
      return <Wrap><div className={d.boxed ? "rounded-3xl p-6 sm:p-8" : ""} style={d.boxed ? { background: "color-mix(in srgb, var(--p) 8%, var(--card))", border: "1px solid var(--line)" } : undefined}>
        <H2>{d.heading}</H2><p className="whitespace-pre-line text-center text-lg leading-relaxed" style={{ color: "var(--muted)" }}>{d.body}</p></div></Wrap>;
    case "benefits":
      return <Wrap><div className="rounded-3xl p-5 sm:p-7" style={{ background: "var(--card)", border: "1px solid var(--line)" }}><H2>{d.heading}</H2>
        <div className={"grid gap-4 " + (d.columns === "2" ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-3")}>
          {(d.items ?? []).map((it: { image: string; text: string }, i: number) => (
            <div key={i} className="overflow-hidden rounded-2xl" style={{ border: "1px solid var(--line)" }}>
              {it.image ? <Img src={it.image} ratio="aspect-square" /> : <div className="grid aspect-[5/3] place-items-center text-3xl" style={{ background: "color-mix(in srgb, var(--p) 10%, transparent)" }}>✓</div>}
              <p className="p-3 text-center text-[15px] font-semibold">{it.text}</p></div>))}
        </div></div></Wrap>;
    case "checklist":
      return <Wrap><div className="rounded-3xl p-6 sm:p-8" style={{ background: "var(--card)", border: "1px solid var(--line)" }}><H2>{d.heading}</H2>
        <ul className="mx-auto max-w-lg space-y-3">{(d.items ?? []).map((it: { text: string }, i: number) => (
          <li key={i} className="flex items-start gap-3 text-lg"><CheckCircle2 className="mt-1 h-5 w-5 flex-none" style={{ color: "var(--p)" }} />{it.text}</li>))}</ul></div></Wrap>;
    case "price":
      return <Wrap><div className="rounded-3xl border-2 p-6 text-center sm:p-8" style={{ borderColor: "var(--p)", background: "var(--card)" }}>
        <p className="text-xl font-bold sm:text-2xl">{d.heading}</p><div className="my-4"><PriceTag page={page} /></div>
        {d.offer_text && <p className="font-semibold" style={{ color: "var(--p)" }}>{d.offer_text}</p>}
        {d.cta_text && <div className="mt-5"><Btn big>{d.cta_text}</Btn></div>}</div></Wrap>;
    case "countdown":
      return <Wrap><H2>{d.heading}</H2><Countdown minutes={Number(d.minutes) || 30} pageId={page.id} /></Wrap>;
    case "reviews":
      return <Wrap><H2>{d.heading}</H2><div className="grid gap-4 sm:grid-cols-2">
        {(d.items ?? []).map((r: { name: string; text: string; rating: number; image: string }, i: number) => (
          <div key={i} className="rounded-2xl p-5" style={{ background: "var(--card)", border: "1px solid var(--line)" }}>
            {r.image && <img src={r.image} alt="" loading="lazy" className="mb-3 w-full rounded-xl object-cover" />}
            <div className="flex gap-0.5">{Array.from({ length: Math.min(5, Math.max(1, Number(r.rating) || 5)) }).map((_, k) => <Star key={k} className="h-4 w-4 fill-amber-400 text-amber-400" />)}</div>
            <p className="mt-2 text-[15px]">“{r.text}”</p><p className="mt-2 text-sm font-bold" style={{ color: "var(--p)" }}>— {r.name}</p></div>))}
      </div></Wrap>;
    case "trust":
      return <Wrap className="!py-6"><div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {(d.items ?? []).map((b: { icon: string; text: string }, i: number) => (
          <div key={i} className="rounded-2xl px-3 py-4 text-center" style={{ background: "var(--card)", border: "1px solid var(--line)" }}>
            <div className="text-2xl">{b.icon}</div><p className="mt-1 text-sm font-semibold">{b.text}</p></div>))}</div></Wrap>;
    case "faq":
      return <Wrap><H2>{d.heading}</H2><div className="space-y-2.5">{(d.items ?? []).map((f: { q: string; a: string }, i: number) => (
        <details key={i} className="group rounded-2xl px-5" style={{ background: "var(--card)", border: "1px solid var(--line)" }}>
          <summary className="flex cursor-pointer list-none items-center justify-between py-4 font-semibold">{f.q}<span className="text-xl transition group-open:rotate-45" style={{ color: "var(--p)" }}>+</span></summary>
          <p className="whitespace-pre-line pb-4" style={{ color: "var(--muted)" }}>{f.a}</p></details>))}</div></Wrap>;
    case "cta":
      return <Wrap className="text-center"><Btn big>{d.text}</Btn>{d.sub && <p className="mt-2 text-sm" style={{ color: "var(--muted)" }}>{d.sub}</p>}</Wrap>;
    case "order_form":
      return <OrderForm s={s} ctx={ctx} />;
    case "spacer":
      return <div style={{ height: Math.min(200, Math.max(0, Number(d.height) || 0)) }} />;
    default:
      return null;
  }
}

/** The Cash on Delivery order form */
function OrderForm({ s, ctx }: { s: Section; ctx: Ctx }) {
  const { page, mode } = ctx;
  const d = s.data; const p = page.product; const st = page.settings;
  const [f, setF] = useState({ name: "", phone: "", address: "", area: "inside" as "inside" | "outside", note: "" });
  const trap = useRef<HTMLInputElement>(null);   // hidden field: real people never fill it, bots usually do
  const [qty, setQty] = useState(1);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const [done, setDone] = useState<null | { order_no: number; total: number }>(null);
  const session = useRef(uid() + uid()); const started = useRef(false); const timer = useRef<number>();
  const charge = f.area === "inside" ? st.delivery_inside : st.delivery_outside;
  const subtotal = (p?.price ?? 0) * qty; const total = subtotal + charge;

  const update = (k: keyof typeof f, v: string) => {
    const next = { ...f, [k]: v }; setF(next);
    if (mode !== "live") return;
    if (!started.current) { started.current = true; track("InitiateCheckout", { value: subtotal, currency: "BDT", content_ids: [p?.id], content_type: "product" }); }
    // Save an "incomplete order" once a real phone number is typed, so the seller can call back
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      const phone = next.phone.replace(/\D/g, "").replace(/^88(?=01)/, "");
      if (/^01[3-9]\d{8}$/.test(phone)) supabase.rpc("save_incomplete", { p_page_id: page.id, p_session: session.current, p_name: next.name, p_phone: phone, p_address: next.address, p_qty: qty }).then(() => {});
    }, 1200);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr("");
    const phone = f.phone.replace(/\D/g, "").replace(/^88(?=01)/, "");
    if (f.name.trim().length < 2) return setErr("আপনার নাম লিখুন।");
    if (!/^01[3-9]\d{8}$/.test(phone)) return setErr("সঠিক মোবাইল নাম্বার লিখুন (01XXXXXXXXX)।");
    if (f.address.trim().length < 5) return setErr("পূর্ণ ঠিকানা লিখুন।");
    if (mode === "preview") return setErr("This is a preview. Publish the page and open its link to place a real order.");
    if (trap.current?.value) { setDone({ order_no: 0, total }); return; }   // bot: pretend it worked, save nothing
    setBusy(true);
    const eventId = "o_" + uid() + uid();
    const { fbp, fbc } = fbCookies();
    const source = new URLSearchParams(location.search);
    const { data, error } = await supabase.rpc("place_order", {
      p_page_id: page.id, p_name: f.name, p_phone: phone, p_address: f.address, p_area: f.area, p_qty: qty, p_note: f.note || null,
      p_session: session.current, p_event_id: eventId, p_fbp: fbp, p_fbc: fbc, p_source: source.get("utm_source") || source.get("ref") || (source.get("fbclid") ? "facebook" : null),
    });
    setBusy(false);
    if (error) return setErr(friendlyError(error));
    const r = data as { order_id: string; order_no: number; total: number };
    track("Purchase", { value: r.total, currency: "BDT", content_ids: [p?.id], content_type: "product", num_items: qty }, eventId);
    supabase.functions.invoke("capi", { body: { order_id: r.order_id } }).catch(() => {});
    setDone({ order_no: r.order_no, total: r.total });
    setTimeout(() => document.getElementById("order")?.scrollIntoView({ behavior: "smooth" }), 50);
  };

  if (!p) return <Wrap><div id="order" className="rounded-2xl p-6 text-center" style={{ background: "var(--card)", border: "1px dashed var(--line)" }}>Choose a product for this page to show the order form.</div></Wrap>;

  if (done) return (
    <Wrap><div id="order" className="rounded-3xl p-8 text-center" style={{ background: "var(--card)", border: "2px solid var(--p)" }}>
      <CheckCircle2 className="mx-auto h-16 w-16" style={{ color: "var(--p)" }} />
      <h2 className="mt-3 text-2xl font-bold">ধন্যবাদ! আপনার অর্ডারটি গ্রহণ করা হয়েছে।</h2>
      <p className="mt-2" style={{ color: "var(--muted)" }}>অর্ডার নং <b>#{bnDigits(done.order_no)}</b> · মোট <b>{bnTaka(done.total)}</b></p>
      <p className="mt-1" style={{ color: "var(--muted)" }}>আমাদের প্রতিনিধি শীঘ্রই আপনাকে কল করে অর্ডার কনফার্ম করবেন।</p>
    </div></Wrap>
  );

  const inputCls = "w-full rounded-xl px-4 py-3 text-base outline-none transition focus:ring-4";
  const inputStyle: CSSProperties = { background: "var(--bg)", border: "1.5px solid var(--line)", color: "var(--fg)" };
  return (
    <Wrap><div id="order" className="scroll-mt-4 rounded-3xl p-5 shadow-xl sm:p-8" style={{ background: "var(--card)", border: "2px solid var(--p)" }}>
      <h2 className="mb-6 text-center text-xl font-bold sm:text-2xl">{d.heading}</h2>
      <form onSubmit={submit} className="grid gap-6 md:grid-cols-2" noValidate>
        <input ref={trap} type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 opacity-0" />
        <div className="space-y-4">
          <p className="font-bold">বিলিং তথ্য</p>
          <label className="block text-sm font-semibold">আপনার নাম *<input className={inputCls + " mt-1.5"} style={inputStyle} value={f.name} onChange={(e) => update("name", e.target.value)} placeholder="আপনার নাম লিখুন" autoComplete="name" /></label>
          <label className="block text-sm font-semibold">মোবাইল নাম্বার *<input className={inputCls + " mt-1.5"} style={inputStyle} value={f.phone} onChange={(e) => update("phone", e.target.value)} placeholder="01XXXXXXXXX" inputMode="tel" autoComplete="tel" /></label>
          <label className="block text-sm font-semibold">সম্পূর্ণ ঠিকানা *<textarea className={inputCls + " mt-1.5 min-h-[84px]"} style={inputStyle} value={f.address} onChange={(e) => update("address", e.target.value)} placeholder="বাসা, রোড, এলাকা, থানা, জেলা" autoComplete="street-address" /></label>
          <div className="text-sm font-semibold">ডেলিভারি এলাকা *
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              {(["inside", "outside"] as const).map((a) => (
                <button type="button" key={a} onClick={() => update("area", a)} className="rounded-xl px-3 py-3 text-left text-sm transition"
                  style={{ border: `2px solid ${f.area === a ? "var(--p)" : "var(--line)"}`, background: f.area === a ? "color-mix(in srgb, var(--p) 8%, transparent)" : "var(--bg)" }}>
                  <b className="block">{a === "inside" ? st.inside_label : st.outside_label}</b>
                  <span style={{ color: "var(--muted)" }}>ডেলিভারি {bnTaka(a === "inside" ? st.delivery_inside : st.delivery_outside)}</span>
                </button>))}
            </div>
          </div>
          {d.show_note_field && <label className="block text-sm font-semibold">নোট (ঐচ্ছিক)<input className={inputCls + " mt-1.5"} style={inputStyle} value={f.note} onChange={(e) => update("note", e.target.value)} placeholder="সাইজ, কালার বা অন্য কিছু" /></label>}
        </div>
        <div>
          <p className="mb-3 font-bold">অর্ডার সারাংশ</p>
          <div className="rounded-2xl p-4" style={{ background: "var(--bg)", border: "1px solid var(--line)" }}>
            <div className="flex items-center gap-3">
              <div className="h-16 w-16 flex-none overflow-hidden rounded-xl"><Img src={p.image_url ?? ""} ratio="aspect-square" small /></div>
              <div className="min-w-0 flex-1"><p className="font-semibold leading-snug">{p.name}</p>
                <p className="text-sm">{p.compare_price && p.compare_price > p.price && <s className="mr-1.5 opacity-60">{bnTaka(p.compare_price)}</s>}<b style={{ color: "var(--p)" }}>{bnTaka(p.price)}</b></p></div>
            </div>
            <div className="mt-3 flex items-center justify-between">
              <div className="flex items-center rounded-full" style={{ border: "1px solid var(--line)" }}>
                <button type="button" className="p-2.5" onClick={() => setQty(Math.max(1, qty - 1))} aria-label="Less"><Minus className="h-4 w-4" /></button>
                <span className="w-8 text-center font-bold">{bnDigits(qty)}</span>
                <button type="button" className="p-2.5" onClick={() => setQty(Math.min(20, qty + 1))} aria-label="More"><Plus className="h-4 w-4" /></button>
              </div>
              <span className="font-semibold">{bnTaka(subtotal)}</span>
            </div>
            <div className="mt-4 space-y-1.5 border-t pt-3 text-sm" style={{ borderColor: "var(--line)" }}>
              <div className="flex justify-between"><span>সাবটোটাল</span><span>{bnTaka(subtotal)}</span></div>
              <div className="flex justify-between"><span>ডেলিভারি চার্জ</span><span>{bnTaka(charge)}</span></div>
              <div className="flex justify-between pt-1 text-lg font-bold"><span>মোট</span><span style={{ color: "var(--p)" }}>{bnTaka(total)}</span></div>
            </div>
          </div>
          {d.note && <p className="mt-3 text-sm" style={{ color: "var(--muted)" }}>{d.note}</p>}
          {err && <p className="mt-3 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{err}</p>}
          <button disabled={busy} className="mt-4 w-full rounded-2xl py-4 text-lg font-bold text-white shadow-lg transition hover:brightness-110 disabled:opacity-60" style={{ background: "var(--p)" }}>
            {busy ? "অপেক্ষা করুন…" : `${d.button_text} — ${bnTaka(total)}`}
          </button>
          <p className="mt-2 text-center text-xs" style={{ color: "var(--muted)" }}>💵 ক্যাশ অন ডেলিভারি — প্রোডাক্ট হাতে পেয়ে টাকা দিন</p>
        </div>
      </form>
    </div></Wrap>
  );
}

/** A whole page: used by the editor preview and the live /p/:slug page */
export function PageView({ page, mode }: { page: PublicPage; mode: RenderMode }) {
  const ctx = { page, mode };
  const wa = page.settings.whatsapp;
  return (
    <div style={themeVars(page.theme)} className={"min-h-full " + (mode === "live" ? "pb-24 sm:pb-8" : "pb-8")}>
      {page.sections.filter((s) => !s.hidden).map((s) => <div key={s.id} data-section={s.id}><SectionView s={s} ctx={ctx} /></div>)}
      {mode === "live" && <div className="fixed bottom-0 left-0 right-0 z-20 flex gap-2 p-3 sm:hidden" style={{ background: "linear-gradient(transparent, color-mix(in srgb, var(--bg) 90%, transparent) 30%)" }}>
        <button onClick={scrollToOrder} className="flex-1 rounded-full py-3.5 font-bold text-white shadow-lg" style={{ background: "var(--p)" }}>অর্ডার করুন</button>
        {wa && <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener" className="grid w-14 place-items-center rounded-full bg-[#25D366] text-white shadow-lg" aria-label="WhatsApp"><Phone className="h-5 w-5" /></a>}
      </div>}
      {mode === "live" && wa && <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener" className="fixed bottom-6 right-6 z-20 hidden h-14 w-14 place-items-center rounded-full bg-[#25D366] text-white shadow-xl sm:grid" aria-label="WhatsApp"><Phone className="h-6 w-6" /></a>}
    </div>
  );
}
