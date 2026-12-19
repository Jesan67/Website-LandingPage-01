import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, CheckCheck, CreditCard, LifeBuoy, ShoppingBag, TimerReset, UserPlus, XCircle } from "lucide-react";
import { supabase } from "../lib/supabase";

type N = { id: string; kind: string; title: string; body: string | null; link: string | null; read_at: string | null; created_at: string };
type Audience = "seller" | "admin";

const ICON: Record<string, [typeof Bell, string]> = {
  order: [ShoppingBag, "bg-emerald-100 text-emerald-700"],
  reply: [LifeBuoy, "bg-tile text-wine-700"],
  ticket: [LifeBuoy, "bg-tile text-wine-700"],
  payment: [CreditCard, "bg-amber-100 text-amber-700"],
  payment_ok: [CreditCard, "bg-emerald-100 text-emerald-700"],
  payment_bad: [XCircle, "bg-red-100 text-red-700"],
  signup: [UserPlus, "bg-sky-100 text-sky-700"],
  plan_soon: [TimerReset, "bg-amber-100 text-amber-700"],
  plan_over: [TimerReset, "bg-red-100 text-red-700"],
};

const ago = (s: string) => {
  const m = Math.round((Date.now() - new Date(s).getTime()) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} hour${h === 1 ? "" : "s"} ago`;
  const d = Math.round(h / 24);
  return d === 1 ? "yesterday" : `${d} days ago`;
};

const pref = (k: string, d: boolean) => { try { const v = localStorage.getItem(k); return v === null ? d : v === "1"; } catch { return d; } };
const setPref = (k: string, v: boolean) => { try { localStorage.setItem(k, v ? "1" : "0"); } catch { /* ignore */ } };

function ding() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx(); const t = ctx.currentTime;
    [[880, 0], [1320, 0.12]].forEach(([f, d]) => {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.type = "sine"; o.frequency.value = f; o.connect(g); g.connect(ctx.destination);
      g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(0.25, t + d + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.35);
      o.start(t + d); o.stop(t + d + 0.4);
    });
    setTimeout(() => ctx.close(), 1000);
  } catch { /* no sound available */ }
}

export function NotificationBell({ userId, audience }: { userId: string; audience: Audience }) {
  const nav = useNavigate();
  const [items, setItems] = useState<N[]>([]);
  const [open, setOpen] = useState(false);
  const [sound, setSound] = useState(() => pref("sf_notif_sound", true));
  const [desk, setDesk] = useState(() => pref("sf_notif_desktop", false) && typeof Notification !== "undefined" && Notification.permission === "granted");
  const box = useRef<HTMLDivElement>(null);
  const soundRef = useRef(sound); soundRef.current = sound;
  const deskRef = useRef(desk); deskRef.current = desk;

  const load = () => supabase.from("notifications").select("id,kind,title,body,link,read_at,created_at")
    .eq("user_id", userId).eq("audience", audience).order("created_at", { ascending: false }).limit(30)
    .then(({ data }) => setItems((data as N[]) ?? []));

  useEffect(() => {
    (async () => {
      if (audience === "seller") await supabase.rpc("plan_reminders");
      load();
    })();
    const ch = supabase.channel(`notif-${audience}-${userId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` }, (payload) => {
        const n = payload.new as N & { audience: string };
        if (n.audience !== audience) return;
        setItems((list) => [n, ...list.filter((x) => x.id !== n.id)].slice(0, 30));
        if (soundRef.current) ding();
        if (deskRef.current && typeof Notification !== "undefined" && Notification.permission === "granted" && document.visibilityState !== "visible") {
          try {
            const dn = new Notification(n.title, { body: n.body ?? "", icon: "/favicon.svg", tag: n.id });
            dn.onclick = () => { window.focus(); if (n.link) nav(n.link); dn.close(); };
          } catch { /* ignore */ }
        }
      })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [userId, audience]); // eslint-disable-line

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", close); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc); };
  }, [open]);

  const unread = items.filter((n) => !n.read_at).length;
  const markAll = async () => {
    setItems((l) => l.map((n) => n.read_at ? n : { ...n, read_at: new Date().toISOString() }));
    await supabase.rpc("mark_notifications_read", { p_audience: audience, p_id: null });
  };
  const openItem = async (n: N) => {
    setOpen(false);
    if (!n.read_at) {
      setItems((l) => l.map((x) => x.id === n.id ? { ...x, read_at: new Date().toISOString() } : x));
      supabase.rpc("mark_notifications_read", { p_audience: audience, p_id: n.id });
    }
    if (n.link) nav(n.link);
  };
  const toggleSound = () => { const v = !sound; setSound(v); setPref("sf_notif_sound", v); if (v) ding(); };
  const toggleDesk = async () => {
    if (desk) { setDesk(false); setPref("sf_notif_desktop", false); return; }
    if (typeof Notification === "undefined") return alert("This browser doesn't support desktop alerts.");
    const p = Notification.permission === "default" ? await Notification.requestPermission() : Notification.permission;
    if (p !== "granted") return alert("Desktop alerts are blocked in your browser. Allow notifications for this site in your browser settings, then try again.");
    setDesk(true); setPref("sf_notif_desktop", true);
  };

  const Switch = ({ on, onClick, label }: { on: boolean; onClick: () => void; label: string }) => (
    <button onClick={onClick} className="flex w-full items-center justify-between gap-3 py-1.5 text-left text-sm" role="switch" aria-checked={on}>
      <span>{label}</span>
      <span className={"relative h-5 w-9 flex-none rounded-full transition " + (on ? "bg-wine-700" : "bg-gray-300")}>
        <span className={"absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition " + (on ? "left-[18px]" : "left-0.5")} />
      </span>
    </button>
  );

  return (
    <div className="relative" ref={box}>
      <button onClick={() => setOpen(!open)} className="relative grid h-10 w-10 place-items-center rounded-full text-ink transition hover:bg-tile" aria-label={`Notifications${unread ? ` (${unread} new)` : ""}`} aria-expanded={open}>
        <Bell className="h-5 w-5" />
        {unread > 0 && <span className="absolute right-1 top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-wine-700 px-1 text-[10px] font-bold text-white ring-2 ring-white">{unread > 9 ? "9+" : unread}</span>}
      </button>
      {open && (
        <div className="fixed inset-x-3 top-[4.25rem] z-50 overflow-hidden rounded-3xl border border-line bg-white shadow-2xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-[380px]">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <p className="font-bold">Notifications</p>
            {unread > 0 && <button onClick={markAll} className="flex items-center gap-1 text-xs font-semibold text-wine-700 hover:underline"><CheckCheck className="h-3.5 w-3.5" />Mark all as read</button>}
          </div>
          <div className="max-h-[60vh] overflow-y-auto scrollbar-thin">
            {!items.length ? (
              <div className="px-6 py-10 text-center">
                <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-tile text-wine-700"><Bell className="h-5 w-5" /></div>
                <p className="font-semibold">No notifications yet</p>
                <p className="mt-1 text-sm text-mut">{audience === "seller" ? "New orders, replies from our team and billing updates will show here." : "New sellers, payments and help messages will show here."}</p>
              </div>
            ) : items.map((n) => {
              const [Icon, cls] = ICON[n.kind] ?? [Bell, "bg-gray-100 text-gray-600"];
              return (
                <button key={n.id} onClick={() => openItem(n)} className={"flex w-full items-start gap-3 px-4 py-3 text-left transition hover:bg-cream " + (n.read_at ? "" : "bg-tile/60")}>
                  <span className={"grid h-9 w-9 flex-none place-items-center rounded-xl " + cls}><Icon className="h-4 w-4" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">{n.title}</span>
                    {n.body && <span className="mt-0.5 block text-[13px] leading-snug text-mut line-clamp-2">{n.body}</span>}
                    <span className="mt-1 block text-[11px] text-mut">{ago(n.created_at)}</span>
                  </span>
                  {!n.read_at && <span className="mt-1.5 h-2 w-2 flex-none rounded-full bg-wine-700" aria-label="New" />}
                </button>
              );
            })}
          </div>
          <div className="border-t border-line bg-cream px-4 py-2.5">
            <Switch on={sound} onClick={toggleSound} label="Play a sound for new notifications" />
            <Switch on={desk} onClick={toggleDesk} label="Desktop alerts (when this tab is in the background)" />
          </div>
        </div>
      )}
    </div>
  );
}
