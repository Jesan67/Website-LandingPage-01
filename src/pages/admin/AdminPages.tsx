import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ExternalLink, Search } from "lucide-react";
import { friendlyError, supabase } from "../../lib/supabase";
import type { Page } from "../../lib/types";
import { PageHeader, PageLoader } from "../../components/ui";
import { dateOnly } from "../../lib/format";
import { loadSellers, type Seller } from "./shared";

export default function AdminPages() {
  const [rows, setRows] = useState<Page[] | null>(null);
  const [sellers, setSellers] = useState<Seller[]>([]);
  const [q, setQ] = useState(""); const [live, setLive] = useState(true);
  const load = async () => {
    const [p, s] = await Promise.all([supabase.from("pages").select("id,seller_id,slug,title,published,views,updated_at").order("updated_at", { ascending: false }).limit(500), loadSellers()]);
    setRows((p.data as Page[]) ?? []); setSellers(s);
  };
  useEffect(() => { load(); }, []);
  if (!rows) return <PageLoader />;
  const name = (id: string) => { const s = sellers.find((x) => x.id === id); return s?.business_name || s?.full_name || "Seller"; };
  const shown = rows.filter((p) => (!live || p.published) && (!q || (p.title + p.slug + name(p.seller_id)).toLowerCase().includes(q.toLowerCase())));
  const toggle = async (p: Page) => {
    if (p.published && !confirm(`Unpublish "${p.title}"? Use this for fake, illegal or reported products. The seller can't see why unless you tell them.`)) return;
    const { error } = await supabase.rpc("admin_set_page_published", { p_id: p.id, p_published: !p.published });
    if (error) alert(friendlyError(error)); else load();
  };
  return (
    <>
      <PageHeader title="Landing pages" text="Every seller's pages. Check what is being sold and take bad pages offline." />
      <div className="card mb-4 flex flex-wrap items-center gap-3 p-3">
        <div className="relative min-w-[240px] flex-1"><Search className="absolute left-3 top-3 h-4 w-4 text-mut" /><input className="input pl-9" placeholder="Search page, link or seller" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-wine-700" checked={live} onChange={(e) => setLive(e.target.checked)} />Published only</label>
      </div>
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="border-b border-line text-left text-xs uppercase tracking-wide text-mut"><tr><th className="p-3">Page</th><th className="p-3">Seller</th><th className="p-3 text-right">Views</th><th className="p-3">Updated</th><th className="p-3">Status</th><th className="p-3" /></tr></thead>
          <tbody>{shown.map((p) => (
            <tr key={p.id} className="border-b border-line/70 last:border-0">
              <td className="p-3"><p className="font-medium">{p.title}</p><a href={`/p/${p.slug}`} target="_blank" rel="noopener" className="inline-flex items-center gap-1 text-xs text-wine-700 hover:underline">/p/{p.slug}<ExternalLink className="h-3 w-3" /></a></td>
              <td className="p-3"><Link to={`/admin/sellers/${p.seller_id}`} className="hover:text-wine-700">{name(p.seller_id)}</Link></td>
              <td className="p-3 text-right">{p.views}</td><td className="p-3">{dateOnly(p.updated_at)}</td>
              <td className="p-3"><span className={"chip " + (p.published ? "bg-emerald-100 text-emerald-800" : "bg-gray-100 text-gray-600")}>{p.published ? "Published" : "Unpublished"}</span></td>
              <td className="p-3 text-right"><button className={p.published ? "btn-danger btn-sm" : "btn-ghost btn-sm"} onClick={() => toggle(p)}>{p.published ? "Unpublish" : "Publish"}</button></td>
            </tr>))}
            {!shown.length && <tr><td colSpan={6} className="p-10 text-center text-mut">No pages found.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
