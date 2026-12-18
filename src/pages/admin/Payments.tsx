import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CreditCard } from "lucide-react";
import { friendlyError, supabase } from "../../lib/supabase";
import { Empty, PageHeader, PageLoader } from "../../components/ui";
import { dateTime, taka } from "../../lib/format";
import { loadSellers, type Pay, type Seller } from "./shared";

export default function Payments() {
  const [rows, setRows] = useState<Pay[] | null>(null);
  const [sellers, setSellers] = useState<Seller[]>([]);
  const [tab, setTab] = useState("pending");
  const load = async () => {
    let q = supabase.from("bill_payments").select("*").order("created_at", { ascending: false }).limit(300);
    if (tab !== "all") q = q.eq("status", tab);
    const [p, s] = await Promise.all([q, loadSellers()]);
    setRows((p.data as Pay[]) ?? []); setSellers(s);
  };
  useEffect(() => { setRows(null); load(); }, [tab]); // eslint-disable-line
  const seller = (id: string) => sellers.find((x) => x.id === id);
  const review = async (p: Pay, approve: boolean) => {
    const s = seller(p.seller_id);
    if (approve && !confirm(`Approve ${taka(p.amount)} from ${s?.business_name || s?.email}?\n\nFirst check in your bKash app that TrxID ${p.trxid} really arrived for this amount.`)) return;
    const note = approve ? null : prompt("Why is it rejected? (the seller sees this)") ?? null;
    if (!approve && note === null) return;
    const { error } = await supabase.rpc("admin_review_payment", { p_id: p.id, p_approve: approve, p_note: note });
    if (error) alert(friendlyError(error)); else load();
  };
  const total = (rows ?? []).filter((r) => r.status === "approved").reduce((a, b) => a + b.amount, 0);

  return (
    <>
      <PageHeader title="Payments" text="bKash Send Money payments from sellers. Check each TrxID in your bKash app before approving." />
      <div className="mb-4 flex flex-wrap gap-1.5">
        {[["pending", "To check"], ["approved", "Approved"], ["rejected", "Rejected"], ["all", "All"]].map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={"chip px-3.5 py-1.5 text-xs " + (tab === k ? "bg-wine-700 text-white" : "bg-white text-ink ring-1 ring-line hover:bg-tile")}>{l}</button>))}
        {tab === "approved" && rows && <span className="ml-auto text-sm text-mut">Shown total: <b className="text-ink">{taka(total)}</b></span>}
      </div>
      {!rows ? <PageLoader /> : !rows.length ? <Empty icon={<CreditCard />} title={tab === "pending" ? "Nothing to check" : "No payments here"} /> : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[820px] text-sm">
            <thead className="border-b border-line text-left text-xs uppercase tracking-wide text-mut"><tr><th className="p-3">Seller</th><th className="p-3">Amount</th><th className="p-3">From bKash</th><th className="p-3">TrxID</th><th className="p-3">Sent</th><th className="p-3" /></tr></thead>
            <tbody>{rows.map((p) => {
              const s = seller(p.seller_id);
              return (
                <tr key={p.id} className="border-b border-line/70 last:border-0">
                  <td className="p-3"><Link to={`/admin/sellers/${p.seller_id}`} className="font-semibold hover:text-wine-700">{s?.business_name || s?.full_name || "Seller"}</Link><p className="text-xs text-mut">{s?.email}</p></td>
                  <td className="p-3"><b>{taka(p.amount)}</b><p className="text-xs text-mut">{p.months} month{p.months > 1 ? "s" : ""}</p></td>
                  <td className="p-3">{p.sender_number}</td><td className="p-3 font-mono">{p.trxid}</td><td className="p-3">{dateTime(p.created_at)}</td>
                  <td className="p-3 text-right">{p.status === "pending" ? <span className="flex justify-end gap-1.5"><button className="btn-primary btn-sm" onClick={() => review(p, true)}>Approve</button><button className="btn-danger btn-sm" onClick={() => review(p, false)}>Reject</button></span>
                    : <span className={"chip capitalize " + (p.status === "approved" ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-700")} title={p.admin_note ?? ""}>{p.status}</span>}</td>
                </tr>);
            })}</tbody>
          </table>
        </div>
      )}
    </>
  );
}
