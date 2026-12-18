// StoreForge Single — site settings. Edit these values, commit, and Cloudflare redeploys.
window.SF_CONFIG = {
  SUPABASE_URL: "https://tfmlotpadkvwneoidmen.supabase.co",
  // Publishable (public) key — safe to ship in the browser. Access is controlled by RLS.
  SUPABASE_KEY: "sb_publishable_C9vCIisG2J85nD5FJchydQ_FiH06K5O",
  // Cloudflare Turnstile site key (public) — same widget as StoreForge. Needed because Supabase login requires a captcha.
  TURNSTILE_SITE_KEY: "0x4AAAAAAGmaActi_fDzgmeG",
  SUPPORT_EMAIL: "storeforgebd@gmail.com",
  // Optional: your WhatsApp number in international format without + (e.g. "8801XXXXXXXXX"). Leave "" to hide the button.
  WHATSAPP: "",
  // Optional: your Facebook page link. Leave "" to hide.
  FACEBOOK_PAGE: ""
};
