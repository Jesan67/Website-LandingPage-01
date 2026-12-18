import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { supabase } from "../../lib/supabase";
import { PageHeader, Spinner, StatCard } from "../../components/ui";
import { STATUSES, STATUS_STYLE, downloadCsv, taka, ymd } from "../../lib/format";
import { DailyChart, type Report } from "./Dashboard";

export default function Reports() {
  const [from, setFrom] = useState(ymd(new Date(Date.now() - 29 * 86400e3)));
  const [to, setTo] = useState(ymd());
  const [rep, setRep] = useState<Report | null>(null);
  useEffect(() => { setRep(null); supabase.rpc("seller_report", { p_from: from, p_to: to }).then(({ data }) => setRep(data as Report)); }, [from, to]);
  const quick = (days: number) => { setFrom(ymd(new Date(Date.now() - (days - 1) * 86400e3))); setTo(ymd()); };
  const done = rep ? (rep.by_status.delivered?.count ?? 0) + (rep.by_status.cancelled?.count ?? 0) + (rep.by_status.returned?.count ?? 0) : 0;
  const success = rep && done ? Math.round(((rep.by_status.delivered?.count ?? 0) / done) * 100) : null;

  return (
    <>
      <PageHeader title="Reports" text="See which pages and ads bring orders, and how many get delivered."
        actions={rep && <button className="btn-ghost" onClick={() => downloadCsv(`report-${from}-${to}.csv`, rep.daily.map((d) => ({ Date: d.day, Orders: d.count, Amount: d.amount })))}><Download className="h-4 w-4" />Download CSV</button>} />
      <div className="card mb-5 flex flex-wrap items-end gap-3 p-3">
        <label className="text-xs font-semibold">From<input type="date" className="input mt-1" value={from} max={to} onChange={(e) => setFrom(e.target.value)} /></label>
        <label className="text-xs font-semibold">To<input type="date" className="input mt-1" value={to} min={from} onChange={(e) => setTo(e.target.value)} /></label>
        <div className="flex gap-1.5">{[[1, "Today"], [7, "7 days"], [30, "30 days"], [90, "90 days"]].map(([d, l]) => <button key={l} className="btn-ghost btn-sm" onClick={() => quick(d as number)}>{l}</button>)}</div>
      </div>
      {!rep ? <Spinner /> : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard label="All orders" value={rep.total_count} sub={taka(rep.total_amount)} />
            <StatCard label="Delivered" value={rep.by_status.delivered?.count ?? 0} sub={taka(rep.by_status.delivered?.amount ?? 0)} accent="#10b981" />
            <StatCard label="Delivery success" value={success === null ? "—" : success + "%"} sub="delivered ÷ (delivered + cancelled + returned)" accent="#8a1a35" />
            <StatCard label="Average order" value={taka(rep.total_count ? rep.total_amount / rep.total_count : 0)} />
          </div>
          <div className="mt-5 grid gap-2 sm:grid-cols-4 lg:grid-cols-8">
            {STATUSES.map((s) => (
              <div key={s} className="card p-3"><span className={"chip capitalize " + STATUS_STYLE[s]}>{s}</span>
                <b className="mt-2 block text-xl font-bold tracking-tight">{rep.by_status[s]?.count ?? 0}</b><span className="text-xs text-ink/55">{taka(rep.by_status[s]?.amount ?? 0)}</span></div>))}
          </div>
          <div className="card mt-5 p-5"><p className="mb-3 font-semibold">Sales per day</p><DailyChart data={rep.daily} from={from} to={to} /></div>
          <div className="mt-5 grid gap-5 lg:grid-cols-2">
            <div className="card p-5"><p className="mb-3 font-semibold">By page</p>
              {!rep.by_page.length ? <p className="text-sm text-ink/55">No orders in this range.</p> : (
                <table className="w-full text-sm"><thead className="text-left text-xs uppercase text-ink/50"><tr><th className="pb-2">Page</th><th className="pb-2 text-right">Views (all time)</th><th className="pb-2 text-right">Orders</th></tr></thead>
                  <tbody>{rep.by_page.map((p) => <tr key={p.title} className="border-t border-line"><td className="py-2">{p.title}</td><td className="py-2 text-right">{p.views}</td><td className="py-2 text-right font-semibold">{p.orders}</td></tr>)}</tbody></table>)}
            </div>
            <div className="card p-5"><p className="mb-1 font-semibold">By source</p><p className="mb-3 text-xs text-ink/55">Add <code className="rounded bg-cream px-1">?ref=fb-ad-1</code> to your page link in each ad to see which one sells best.</p>
              {Object.entries(rep.by_source).sort((a, b) => b[1] - a[1]).map(([k, v]) => (
                <div key={k} className="mb-2"><div className="flex justify-between text-sm"><span>{k}</span><b>{v}</b></div>
                  <div className="mt-1 h-2 rounded-full bg-cream"><div className="h-2 rounded-full bg-wine-600" style={{ width: `${(v / Math.max(1, rep.total_count)) * 100}%` }} /></div></div>))}
              {!Object.keys(rep.by_source).length && <p className="text-sm text-ink/55">No orders in this range.</p>}
            </div>
          </div>
        </>
      )}
    </>
  );
}
