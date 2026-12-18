import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Search } from "lucide-react";
import { supabase } from "../../lib/supabase";
import type { Order } from "../../lib/types";
import { PageHeader, PageLoader, StatusChip } from "../../components/ui";
import { STATUSES, dateTime, taka } from "../../lib/format";
import { loadSellers, type Seller } from "./shared";

export default function AdminOrders() {
  const [rows, setRows] = useState<Order[] | null>(null);
  const [sellers, setSellers] = useState<Seller[]>([]);
  const [status, setStatus] = useState("all"); const [q, setQ] = useState("");
  useEffect(() => {
    let query = supabase.from("orders").select("*").order("created_at", { ascending: false }).limit(300);
    if (status !== "all") query = query.eq("status", status);
    const term = q.trim().replace(/[,()%]/g, "");
    if (term) query = query.or(`customer_name.ilike.%${term}%,phone.ilike.%${term}%,product_name.ilike.%${term}%`);
    const t = setTimeout(() => Promise.all([query, sellers.length ? Promise.resolve(sellers) : loadSellers()]).then(([o, s]) => { setRows((o.data as Order[]) ?? []); setSellers(s); }), q ? 300 : 0);
    return () => clearTimeout(t);
  }, [status, q]); // eslint-disable-line
  const name = (id: string) => { const s = sellers.find((x) => x.id === id); return s?.business_name || s?.full_name || "Seller"; };
  const total = (rows ?? []).reduce((a, b) => a + b.total, 0);

  return (
    <>
      <PageHeader title="All orders" text="Orders across every seller (newest 300). Read-only — sellers manage their own orders." />
      <div className="mb-3 flex gap-1.5 overflow-x-auto pb-1 scrollbar-thin">
        {["all", ...STATUSES].map((s) => <button key={s} onClick={() => setStatus(s)} className={"chip flex-none px-3 py-1.5 text-xs capitalize " + (status === s ? "bg-wine-700 text-white" : "bg-white text-ink ring-1 ring-line hover:bg-tile")}>{s}</button>)}
      </div>
      <div className="card mb-4 flex items-center gap-3 p-3">
        <div className="relative flex-1"><Search className="absolute left-3 top-3 h-4 w-4 text-mut" /><input className="input pl-9" placeholder="Search customer, phone or product" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        {rows && <span className="whitespace-nowrap text-sm text-mut">{rows.length} orders · <b className="text-ink">{taka(total)}</b></span>}
      </div>
      {!rows ? <PageLoader /> : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[820px] text-sm">
            <thead className="border-b border-line text-left text-xs uppercase tracking-wide text-mut"><tr><th className="p-3">Order</th><th className="p-3">Seller</th><th className="p-3">Customer</th><th className="p-3">Product</th><th className="p-3 text-right">Total</th><th className="p-3">Status</th></tr></thead>
            <tbody>{rows.map((o) => (
              <tr key={o.id} className="border-b border-line/70 last:border-0">
                <td className="p-3"><b>#{o.order_no}</b><p className="text-xs text-mut">{dateTime(o.created_at)}</p></td>
                <td className="p-3"><Link to={`/admin/sellers/${o.seller_id}`} className="hover:text-wine-700">{name(o.seller_id)}</Link></td>
                <td className="p-3">{o.customer_name}<p className="text-xs text-mut">{o.phone}</p></td>
                <td className="p-3"><p className="max-w-[220px] truncate">{o.product_name}</p><p className="text-xs text-mut">× {o.quantity}</p></td>
                <td className="p-3 text-right font-semibold">{taka(o.total)}</td><td className="p-3"><StatusChip status={o.status} /></td>
              </tr>))}
              {!rows.length && <tr><td colSpan={6} className="p-10 text-center text-mut">No orders found.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
