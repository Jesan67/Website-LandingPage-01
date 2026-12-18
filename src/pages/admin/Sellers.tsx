import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Download, Search } from "lucide-react";
import { PageHeader, PageLoader } from "../../components/ui";
import { dateOnly, downloadCsv } from "../../lib/format";
import { STATE_LABEL, STATE_STYLE, loadSellers, sellerState, type PlanState, type Seller } from "./shared";

const FILTERS: [string, string][] = [["all", "All"], ["paid", "Paid"], ["trial", "On trial"], ["expired", "Not paid"], ["suspended", "Suspended"]];

export default function Sellers() {
  const [rows, setRows] = useState<Seller[] | null>(null);
  const [params, setParams] = useSearchParams();
  const filter = params.get("filter") ?? "all";
  const [q, setQ] = useState("");
  useEffect(() => { loadSellers().then(setRows); }, []);
  if (!rows) return <PageLoader />;
  const withState = rows.map((s) => ({ ...s, ...sellerState(s) }));
  const count = (f: string) => (f === "all" ? rows.length : withState.filter((s) => s.state === f).length);
  const shown = withState.filter((s) => (filter === "all" || s.state === (filter as PlanState)) &&
    (!q || [s.email, s.full_name, s.phone, s.business_name].join(" ").toLowerCase().includes(q.toLowerCase())));

  return (
    <>
      <PageHeader title="Sellers" text="Everyone who signed up, and whether they're paying."
        actions={<button className="btn-ghost" onClick={() => downloadCsv("sellers.csv", shown.map((s) => ({ Business: s.business_name, Name: s.full_name, Email: s.email, Phone: s.phone, Joined: dateOnly(s.created_at), Status: STATE_LABEL[s.state], "Plan ends": dateOnly(s.end), Pages: s.pages, Orders: s.orders })))}><Download className="h-4 w-4" />CSV</button>} />
      <div className="mb-3 flex flex-wrap gap-1.5">
        {FILTERS.map(([k, l]) => (
          <button key={k} onClick={() => setParams(k === "all" ? {} : { filter: k })} className={"chip px-3.5 py-1.5 text-xs " + (filter === k ? "bg-wine-700 text-white" : "bg-white text-ink ring-1 ring-line hover:bg-tile")}>
            {l} <span className="opacity-70">{count(k)}</span></button>))}
      </div>
      <div className="card mb-4 p-3"><div className="relative"><Search className="absolute left-3 top-3 h-4 w-4 text-mut" /><input className="input pl-9" placeholder="Search name, business, email or phone" value={q} onChange={(e) => setQ(e.target.value)} /></div></div>
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[820px] text-sm">
          <thead className="border-b border-line text-left text-xs uppercase tracking-wide text-mut"><tr>
            <th className="p-3">Seller</th><th className="p-3">Phone</th><th className="p-3">Joined</th><th className="p-3">Status</th><th className="p-3">Plan ends</th><th className="p-3 text-right">Pages</th><th className="p-3 text-right">Orders</th></tr></thead>
          <tbody>{shown.map((s) => (
            <tr key={s.id} className="border-b border-line/70 last:border-0 hover:bg-cream">
              <td className="p-3"><Link to={`/admin/sellers/${s.id}`} className="font-semibold hover:text-wine-700">{s.business_name || s.full_name || "—"}</Link>
                {s.is_admin && <span className="chip ml-1.5 bg-ink text-white">admin</span>}<p className="text-xs text-mut">{s.email}</p></td>
              <td className="p-3">{s.phone ?? "—"}</td><td className="p-3">{dateOnly(s.created_at)}</td>
              <td className="p-3"><span className={"chip " + STATE_STYLE[s.state]}>{STATE_LABEL[s.state]}</span></td>
              <td className="p-3">{dateOnly(s.end)}</td><td className="p-3 text-right">{s.pages}</td><td className="p-3 text-right">{s.orders}</td>
            </tr>))}
            {!shown.length && <tr><td colSpan={7} className="p-10 text-center text-mut">No sellers here.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
