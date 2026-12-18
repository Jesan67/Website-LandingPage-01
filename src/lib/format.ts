export const taka = (n: number | null | undefined) => "৳" + Math.round(Number(n || 0)).toLocaleString("en-IN");
export const bnDigits = (s: string | number) => String(s).replace(/[0-9]/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)]);
export const bnTaka = (n: number) => bnDigits(Math.round(n).toLocaleString("en-IN")) + "৳";
export const dateTime = (s: string) =>
  new Date(s).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hour12: true, timeZone: "Asia/Dhaka" });
export const dateOnly = (s: string | Date) =>
  new Date(s).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Dhaka" });
/** yyyy-mm-dd in Dhaka time */
export const ymd = (d = new Date()) => new Date(d.getTime() + 6 * 3600e3).toISOString().slice(0, 10);
/** Page link words: drops pasted web addresses (https://www.facebook.com/...) and keeps short English words */
export const slugify = (s: string) =>
  s.toLowerCase().trim()
    .replace(/^(https?:\/\/)?(www\.|m\.|web\.)?(facebook\.com|fb\.com|instagram\.com)\/?/, "")
    .replace(/^https?:\/\//, "").replace(/^www\./, "")
    .normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50);
export const daysLeft = (iso: string | null) => (iso ? Math.ceil((new Date(iso).getTime() - Date.now()) / 86400e3) : 0);
export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

export const STATUSES = ["pending", "confirmed", "processing", "hold", "shipped", "delivered", "cancelled", "returned"] as const;
export type OrderStatus = (typeof STATUSES)[number];
export const STATUS_STYLE: Record<string, string> = {
  pending: "bg-amber-100 text-amber-800", confirmed: "bg-blue-100 text-blue-800", processing: "bg-indigo-100 text-indigo-800",
  hold: "bg-orange-100 text-orange-800", shipped: "bg-violet-100 text-violet-800", delivered: "bg-emerald-100 text-emerald-800",
  cancelled: "bg-red-100 text-red-700", returned: "bg-rose-100 text-rose-800",
};

export function downloadCsv(name: string, rows: Record<string, unknown>[]) {
  if (!rows.length) return;
  const keys = Object.keys(rows[0]);
  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csv = "\ufeff" + [keys.join(","), ...rows.map((r) => keys.map((k) => esc(r[k])).join(","))].join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  a.download = name; a.click(); URL.revokeObjectURL(a.href);
}
