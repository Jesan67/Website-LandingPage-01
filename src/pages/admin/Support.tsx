import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { LifeBuoy } from "lucide-react";
import { friendlyError, supabase } from "../../lib/supabase";
import { Alert, Empty, PageHeader, PageLoader } from "../../components/ui";
import { dateTime } from "../../lib/format";
import { loadSellers, type Seller } from "./shared";

type Ticket = { id: string; ticket_no: number; seller_id: string; topic: string; subject: string; message: string; status: "open" | "answered" | "closed"; admin_reply: string | null; replied_at: string | null; created_at: string };
const STATUS: Record<Ticket["status"], [string, string]> = {
  open: ["Needs reply", "bg-amber-100 text-amber-800"], answered: ["Answered", "bg-emerald-100 text-emerald-800"], closed: ["Closed", "bg-gray-100 text-gray-600"],
};
const TOPIC: Record<string, string> = { pages: "Landing pages", orders: "Orders", courier: "Courier", facebook: "Facebook", billing: "Billing", account: "Account", other: "Other" };

export default function Support() {
  const [rows, setRows] = useState<Ticket[] | null>(null);
  const [sellers, setSellers] = useState<Seller[]>([]);
  const [tab, setTab] = useState<"open" | "answered" | "closed" | "all">("open");
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [err, setErr] = useState("");

  const load = async () => {
    let q = supabase.from("support_tickets").select("*").order("created_at", { ascending: tab === "open" }).limit(300);
    if (tab !== "all") q = q.eq("status", tab);
    const [t, s] = await Promise.all([q, loadSellers()]);
    setRows((t.data as Ticket[]) ?? []); setSellers(s);
  };
  useEffect(() => { setRows(null); load(); }, [tab]); // eslint-disable-line
  const seller = (id: string) => sellers.find((x) => x.id === id);

  const reply = async (t: Ticket, status: Ticket["status"]) => {
    setErr("");
    const text = (draft[t.id] ?? "").trim();
    if (status === "answered" && !text && !t.admin_reply) return setErr(`Write a reply for #${t.ticket_no} first.`);
    const { error } = await supabase.rpc("admin_reply_ticket", { p_id: t.id, p_reply: text, p_status: status });
    if (error) return setErr(friendlyError(error));
    setDraft((d) => ({ ...d, [t.id]: "" })); load();
  };

  return (
    <>
      <PageHeader title="Help messages" text="Questions sellers sent from the Help Center. Your reply shows in their dashboard." />
      <div className="mb-4 flex flex-wrap gap-1.5">
        {(["open", "answered", "closed", "all"] as const).map((k) => (
          <button key={k} onClick={() => setTab(k)} className={"rounded-full px-4 py-1.5 text-sm font-semibold " + (tab === k ? "bg-wine-700 text-white" : "bg-white text-ink ring-1 ring-line hover:bg-tile")}>
            {k === "open" ? "Needs reply" : k[0].toUpperCase() + k.slice(1)}</button>
        ))}
      </div>
      {err && <div className="mb-4"><Alert>{err}</Alert></div>}
      {!rows ? <PageLoader /> : !rows.length ? (
        <Empty icon={<LifeBuoy />} title={tab === "open" ? "No messages waiting" : "Nothing here"} text="New messages from sellers will show here." />
      ) : (
        <div className="space-y-3">
          {rows.map((t) => {
            const s = seller(t.seller_id);
            return (
              <div key={t.id} className="card p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold">#{t.ticket_no} · {t.subject}</p>
                    <p className="text-xs text-mut">
                      <Link to={`/admin/sellers/${t.seller_id}`} className="font-semibold text-wine-700 hover:underline">{s?.business_name || s?.full_name || "Seller"}</Link>
                      {s?.email && <> · {s.email}</>}{s?.phone && <> · {s.phone}</>} · {TOPIC[t.topic] ?? t.topic} · {dateTime(t.created_at)}
                    </p>
                  </div>
                  <span className={"chip " + STATUS[t.status][1]}>{STATUS[t.status][0]}</span>
                </div>
                <p className="mt-3 whitespace-pre-wrap text-[15px]">{t.message}</p>
                {t.admin_reply && (
                  <div className="mt-4 rounded-2xl bg-tile p-4">
                    <p className="mb-1 text-xs font-bold uppercase tracking-wider text-wine-700">Your reply{t.replied_at && <span className="ml-2 font-normal normal-case tracking-normal text-mut">{dateTime(t.replied_at)}</span>}</p>
                    <p className="whitespace-pre-wrap text-[15px]">{t.admin_reply}</p>
                  </div>
                )}
                {t.status !== "closed" && (
                  <div className="mt-4 space-y-2">
                    <textarea className="input min-h-[90px]" maxLength={3000} placeholder={t.admin_reply ? "Write a new reply (replaces the one above)…" : "Write your reply…"}
                      value={draft[t.id] ?? ""} onChange={(e) => setDraft({ ...draft, [t.id]: e.target.value })} />
                    <div className="flex flex-wrap justify-end gap-2">
                      <button className="btn-ghost btn-sm" onClick={() => reply(t, "closed")}>Close without reply</button>
                      <button className="btn-primary btn-sm" onClick={() => reply(t, "answered")}>Send reply</button>
                    </div>
                  </div>
                )}
                {t.status === "closed" && <div className="mt-3 text-right"><button className="btn-ghost btn-sm" onClick={() => reply(t, "open")}>Reopen</button></div>}
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
