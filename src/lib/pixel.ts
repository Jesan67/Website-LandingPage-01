// Facebook Pixel in the browser. The same event_id is sent to the Conversions API from the server,
// so Facebook counts each purchase once even when both arrive.
type Fbq = ((...a: unknown[]) => void) & { callMethod?: (...a: unknown[]) => void; queue: unknown[]; push: unknown; loaded: boolean; version: string };
declare global { interface Window { fbq?: Fbq; _fbq?: Fbq } }

let loadedId: string | null = null;

export function initPixel(pixelId: string | null | undefined) {
  if (!pixelId || !/^\d{5,20}$/.test(pixelId) || loadedId === pixelId) return;
  if (!window.fbq) {
    const f = function (...args: unknown[]) { f.callMethod ? f.callMethod(...args) : f.queue.push(args); } as Fbq;
    f.push = f; f.loaded = true; f.version = "2.0"; f.queue = [];
    window.fbq = f; window._fbq = f;
    const s = document.createElement("script");
    s.async = true; s.src = "https://connect.facebook.net/en_US/fbevents.js";
    document.head.appendChild(s);
  }
  window.fbq!("init", pixelId);
  window.fbq!("track", "PageView");
  loadedId = pixelId;
}

export function track(event: string, params?: Record<string, unknown>, eventId?: string) {
  if (!loadedId || !window.fbq) return;
  window.fbq("trackSingle", loadedId, event, params ?? {}, eventId ? { eventID: eventId } : undefined);
}

export function fbCookies() {
  const get = (n: string) => document.cookie.split("; ").find((c) => c.startsWith(n + "="))?.split("=")[1] ?? null;
  let fbc = get("_fbc");
  const clid = new URLSearchParams(location.search).get("fbclid");
  if (!fbc && clid) fbc = `fb.1.${Date.now()}.${clid}`;
  return { fbp: get("_fbp"), fbc };
}
