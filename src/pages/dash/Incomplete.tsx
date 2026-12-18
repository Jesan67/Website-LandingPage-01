import { useEffect, useState } from "react";
import { MessageCircle, Phone, TimerReset } from "lucide-react";
import { me, supabase } from "../../lib/supabase";
import { Empty, PageHeader, PageLoader } from "../../components/ui";
import { dateTime } from "../../lib/format";

interface Row { id: string; page_id: string; customer_name: string | null; phone: string; address: string | null; quantity: number | null; status: string; updated_at: string; pages?: { title: string } | null }

export default function Incomplete() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [tab, setTab] = useState("open");
  const load = () => supabase.from("incomplete_orders").select("*, pages(title)").eq("seller_id", me.id).eq("status", tab).order("updated_at", { ascending: false }).limit(200)
    .then(({ data }) => setRows((data as Row[]) ?? []));
  useEffect(() => { setRows(null); load(); }, [tab]); // eslint-disable-line
  const mark = async (id: string, status: string) => { await supabase.from("incomplete_orders").update({ status }).eq("id", id); load(); };

  return (
    <>
      <PageHeader title="Incomplete orders" text="People who typed their phone number in your order form but didn't finish. Call them — many will order." />
      <div className="mb-4 flex gap-1.5">
        {[["open", "Still open"], ["contacted", "Contacted"], ["converted", "Ordered later"], ["fake", "Fake"]].map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={"chip px-3 py-1.5 text-xs " + (tab === k ? "bg-wine-700 text-white" : "bg-white text-ink/70 ring-1 ring-line")}>{l}</button>))}
      </div>
      {!rows ? <PageLoader /> : !rows.length ? <Empty icon={<TimerReset />} title="Nothing here" text="New unfinished checkouts appear here about a second after the customer types a phone number." /> : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {rows.map((r) => (
            <div key={r.id} className="card p-4">
              <div className="flex justify-between gap-2"><p className="font-semibold">{r.customer_name || "No name yet"}</p><span className="text-xs text-ink/50">{dateTime(r.updated_at)}</span></div>
              <p className="text-sm font-medium text-wine-700">{r.phone}</p>
              {r.address && <p className="mt-1 font-bn text-sm text-ink/70">{r.address}</p>}
              <p className="mt-1 text-xs text-ink/50">{r.pages?.title ?? "Page"} · qty {r.quantity ?? 1}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <a href={`tel:${r.phone}`} className="btn-primary btn-sm"><Phone className="h-3.5 w-3.5" />Call</a>
                <a href={`https://wa.me/88${r.phone}`} target="_blank" rel="noopener" className="btn-ghost btn-sm"><MessageCircle className="h-3.5 w-3.5" />WhatsApp</a>
                {tab === "open" && <><button className="btn-ghost btn-sm" onClick={() => mark(r.id, "contacted")}>Contacted</button><button className="btn-ghost btn-sm" onClick={() => mark(r.id, "fake")}>Fake</button></>}
                {tab !== "open" && tab !== "converted" && <button className="btn-ghost btn-sm" onClick={() => mark(r.id, "open")}>Re-open</button>}
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
