import { useEffect, useState } from "react";
import { Megaphone, Trash2 } from "lucide-react";
import { friendlyError, supabase } from "../../lib/supabase";
import { Alert, Empty, Field, PageHeader, Toggle } from "../../components/ui";
import { dateTime } from "../../lib/format";

interface Ann { id: string; title: string; body: string | null; kind: string; active: boolean; created_at: string }
export const ANN_STYLE: Record<string, string> = { info: "border-wine-100 bg-tile text-wine-800", warning: "border-amber-200 bg-amber-50 text-amber-900", success: "border-emerald-200 bg-emerald-50 text-emerald-800" };

export default function Announcements() {
  const [rows, setRows] = useState<Ann[]>([]);
  const [f, setF] = useState({ title: "", body: "", kind: "info" });
  const [err, setErr] = useState("");
  const load = () => supabase.from("announcements").select("*").order("created_at", { ascending: false }).then(({ data }) => setRows((data as Ann[]) ?? []));
  useEffect(() => { load(); }, []);
  const add = async () => {
    setErr("");
    if (f.title.trim().length < 2) return setErr("Write a title.");
    const { error } = await supabase.from("announcements").insert({ title: f.title.trim(), body: f.body.trim() || null, kind: f.kind });
    if (error) setErr(friendlyError(error)); else { setF({ title: "", body: "", kind: "info" }); load(); }
  };
  return (
    <>
      <PageHeader title="Announcements" text="Messages shown at the top of every seller's dashboard — new features, price changes, holiday delivery delays." />
      <div className="grid gap-5 lg:grid-cols-[1fr_1.2fr]">
        <div className="card space-y-4 p-5">
          <p className="font-semibold">New announcement</p>
          <Field label="Title"><input className="input" value={f.title} maxLength={120} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="e.g. New template: Eid collection" /></Field>
          <Field label="Message (optional)"><textarea className="input min-h-[90px] font-bn" value={f.body} maxLength={1000} onChange={(e) => setF({ ...f, body: e.target.value })} /></Field>
          <Field label="Colour"><select className="input" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}><option value="info">Wine (news)</option><option value="success">Green (good news)</option><option value="warning">Yellow (warning)</option></select></Field>
          {err && <Alert>{err}</Alert>}
          <button className="btn-primary w-full" onClick={add}>Publish to all sellers</button>
        </div>
        <div className="space-y-3">
          {!rows.length ? <Empty icon={<Megaphone />} title="No announcements yet" /> : rows.map((a) => (
            <div key={a.id} className={"rounded-3xl border p-4 " + ANN_STYLE[a.kind]}>
              <div className="flex items-start justify-between gap-3">
                <div><p className="font-semibold">{a.title}</p>{a.body && <p className="mt-1 whitespace-pre-line text-sm">{a.body}</p>}<p className="mt-2 text-xs opacity-70">{dateTime(a.created_at)}</p></div>
                <div className="flex flex-none items-center gap-2">
                  <Toggle checked={a.active} onChange={async (v) => { await supabase.from("announcements").update({ active: v }).eq("id", a.id); load(); }} label={a.active ? "Showing" : "Hidden"} />
                  <button className="rounded-full p-1.5 hover:bg-white/60" onClick={async () => { if (confirm("Delete this announcement?")) { await supabase.from("announcements").delete().eq("id", a.id); load(); } }} aria-label="Delete"><Trash2 className="h-4 w-4" /></button>
                </div>
              </div>
            </div>))}
        </div>
      </div>
    </>
  );
}
