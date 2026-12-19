import { useEffect, type ReactNode } from "react";
import { Loader2, ShoppingBag, X } from "lucide-react";
import { STATUS_STYLE } from "../lib/format";

export function Spinner({ className = "" }: { className?: string }) {
  return <Loader2 className={"h-5 w-5 animate-spin text-wine-600 " + className} />;
}
export function PageLoader() {
  return <div className="grid min-h-[50vh] place-items-center"><Spinner className="h-8 w-8" /></div>;
}
export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
      {hint && !error && <span className="mt-1 block text-xs text-ink/55">{hint}</span>}
      {error && <span className="mt-1 block text-xs font-medium text-red-600">{error}</span>}
    </label>
  );
}
export function StatusChip({ status }: { status: string }) {
  return <span className={"chip capitalize " + (STATUS_STYLE[status] ?? "bg-gray-100 text-gray-700")}>{status}</span>;
}
export function Alert({ kind = "error", children }: { kind?: "error" | "ok" | "info" | "warn"; children: ReactNode }) {
  const s = { error: "bg-red-50 text-red-700 border-red-200", ok: "bg-emerald-50 text-emerald-800 border-emerald-200",
    info: "bg-wine-50 text-wine-800 border-wine-100", warn: "bg-amber-50 text-amber-900 border-amber-200" }[kind];
  return <div className={"rounded-xl border px-4 py-3 text-sm " + s}>{children}</div>;
}
export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-wine-950/60 p-4 backdrop-blur-sm" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={"my-8 w-full rounded-2xl bg-white shadow-2xl " + (wide ? "max-w-5xl" : "max-w-lg")}>
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h3 className="text-lg font-bold tracking-tight">{title}</h3>
          <button onClick={onClose} className="rounded-full p-1.5 hover:bg-cream" aria-label="Close"><X className="h-5 w-5" /></button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}
export function Empty({ icon, title, text, action }: { icon?: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="card flex flex-col items-center px-6 py-14 text-center">
      {icon && <div className="mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-wine-50 text-wine-600">{icon}</div>}
      <p className="font-semibold">{title}</p>
      {text && <p className="mt-1 max-w-sm text-sm text-ink/60">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
export function StatCard({ label, value, sub, accent }: { label: string; value: ReactNode; sub?: ReactNode; accent?: string }) {
  return (
    <div className="card p-4">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-ink/55">
        {accent && <span className="h-2 w-2 rounded-full" style={{ background: accent }} />}{label}
      </div>
      <div className="mt-1.5 text-2xl font-bold tracking-tight text-wine-800">{value}</div>
      {sub && <div className="mt-0.5 text-xs text-ink/55">{sub}</div>}
    </div>
  );
}
export function PageHeader({ title, text, actions }: { title: string; text?: string; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink">{title}</h1>
        {text && <p className="mt-0.5 text-sm text-ink/60">{text}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button type="button" onClick={() => onChange(!checked)} className="inline-flex items-center gap-2 text-sm" aria-pressed={checked}>
      <span className={"relative h-6 w-11 rounded-full transition " + (checked ? "bg-wine-700" : "bg-gray-300")}>
        <span className={"absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition " + (checked ? "left-[22px]" : "left-0.5")} />
      </span>
      {label}
    </button>
  );
}
export function Logo({ light = false }: { light?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-wine-700 text-white shadow-wine"><ShoppingBag className="h-[18px] w-[18px]" /></span>
      <span className="leading-none">
        <b className={"block text-[19px] font-bold tracking-tight " + (light ? "text-white" : "text-wine-700")}>StoreForge</b>
        <small className={"mt-0.5 block text-[10px] font-semibold uppercase tracking-[.2em] " + (light ? "text-white/60" : "text-mut")}>Landing Pages</small>
      </span>
    </span>
  );
}
