import { useEffect, useState } from "react";
import { ImagePlus, Package, Pencil, Plus, Trash2 } from "lucide-react";
import { friendlyError, me, supabase } from "../../lib/supabase";
import { useAuth } from "../../lib/auth";
import type { Product } from "../../lib/types";
import { ImagePickerModal } from "../../components/ImageLibrary";
import { Alert, Empty, Field, Modal, PageHeader, PageLoader, Toggle } from "../../components/ui";
import { taka } from "../../lib/format";

const blank = { name: "", price: "", compare_price: "", image_url: "", weight_kg: "0.5", active: true };

export default function Products() {
  const { session } = useAuth();
  const [items, setItems] = useState<Product[] | null>(null);
  const [edit, setEdit] = useState<Product | "new" | null>(null);
  const [f, setF] = useState(blank);
  const [picker, setPicker] = useState(false);
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);

  const load = () => supabase.from("products").select("*").eq("seller_id", me.id).order("created_at", { ascending: false }).then(({ data }) => setItems((data as Product[]) ?? []));
  useEffect(() => { load(); }, []);

  const open = (p: Product | "new") => {
    setErr(""); setEdit(p);
    setF(p === "new" ? blank : { name: p.name, price: String(p.price), compare_price: p.compare_price ? String(p.compare_price) : "", image_url: p.image_url ?? "", weight_kg: String(p.weight_kg), active: p.active });
  };
  const save = async () => {
    setErr("");
    const price = Number(f.price), cmp = f.compare_price ? Number(f.compare_price) : null;
    if (!f.name.trim()) return setErr("Write the product name.");
    if (!Number.isInteger(price) || price < 0) return setErr("Price must be a whole number of taka.");
    if (cmp !== null && (!Number.isInteger(cmp) || cmp <= price)) return setErr("The regular price must be higher than the selling price (or leave it empty).");
    setBusy(true);
    const row = { name: f.name.trim(), price, compare_price: cmp, image_url: f.image_url || null, weight_kg: Number(f.weight_kg) || 0.5, active: f.active };
    const { error } = edit === "new"
      ? await supabase.from("products").insert({ ...row, seller_id: session!.user.id })
      : await supabase.from("products").update(row).eq("id", (edit as Product).id);
    setBusy(false);
    if (error) return setErr(friendlyError(error));
    setEdit(null); load();
  };
  const remove = async (p: Product) => {
    if (!confirm(`Delete "${p.name}"? Pages using it will stop taking orders until you pick another product.`)) return;
    await supabase.from("products").delete().eq("id", p.id); load();
  };

  if (!items) return <PageLoader />;
  return (
    <>
      <PageHeader title="Products" text="The price on your pages and order forms always comes from here." actions={<button className="btn-primary" onClick={() => open("new")}><Plus className="h-4 w-4" />Add product</button>} />
      {!items.length ? <Empty icon={<Package />} title="No products yet" text="Add the product you want to sell, with its price and photo." action={<button className="btn-primary" onClick={() => open("new")}>Add product</button>} /> : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((p) => (
            <div key={p.id} className="card flex gap-3 p-3">
              <div className="h-20 w-20 flex-none overflow-hidden rounded-xl bg-cream">{p.image_url ? <img src={p.image_url} alt="" className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center text-ink/30"><Package /></div>}</div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{p.name}</p>
                <p className="text-sm"><b className="text-wine-700">{taka(p.price)}</b>{p.compare_price && <s className="ml-1.5 text-ink/45">{taka(p.compare_price)}</s>}</p>
                {!p.active && <span className="chip mt-1 bg-gray-100 text-gray-600">Hidden</span>}
                <div className="mt-2 flex gap-1.5">
                  <button className="btn-ghost btn-sm" onClick={() => open(p)}><Pencil className="h-3.5 w-3.5" />Edit</button>
                  <button className="btn-danger btn-sm" onClick={() => remove(p)} aria-label="Delete"><Trash2 className="h-3.5 w-3.5" /></button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit === "new" ? "Add product" : "Edit product"}>
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => setPicker(true)} className="grid h-24 w-24 flex-none place-items-center overflow-hidden rounded-2xl border border-dashed border-line bg-cream hover:border-wine-600">
              {f.image_url ? <img src={f.image_url} alt="" className="h-full w-full object-cover" /> : <ImagePlus className="h-6 w-6 text-ink/40" />}
            </button>
            <div className="text-sm"><button className="font-semibold text-wine-600 hover:underline" onClick={() => setPicker(true)}>{f.image_url ? "Change photo" : "Add product photo"}</button>
              <p className="text-xs text-ink/55">Shown in the order form and page header.</p></div>
          </div>
          <Field label="Product name"><input className="input font-bn" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="e.g. Aloe Vera Soothing Gel 300ml" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Selling price (৳)"><input className="input" inputMode="numeric" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value.replace(/\D/g, "") })} /></Field>
            <Field label="Regular price (৳)" hint="Optional. Shown crossed out."><input className="input" inputMode="numeric" value={f.compare_price} onChange={(e) => setF({ ...f, compare_price: e.target.value.replace(/\D/g, "") })} /></Field>
          </div>
          <Field label="Weight (kg)" hint="Used when booking the courier."><input className="input" inputMode="decimal" value={f.weight_kg} onChange={(e) => setF({ ...f, weight_kg: e.target.value })} /></Field>
          <Toggle checked={f.active} onChange={(v) => setF({ ...f, active: v })} label="Available for orders" />
          {err && <Alert>{err}</Alert>}
          <div className="flex justify-end gap-2"><button className="btn-ghost" onClick={() => setEdit(null)}>Cancel</button><button className="btn-primary" disabled={busy} onClick={save}>{busy ? "Saving…" : "Save product"}</button></div>
        </div>
        <ImagePickerModal open={picker} onClose={() => setPicker(false)} onPick={(u) => setF((x) => ({ ...x, image_url: u }))} />
      </Modal>
    </>
  );
}
