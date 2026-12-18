export interface Profile {
  id: string; full_name: string; phone: string | null; business_name: string | null; fb_page: string | null; address: string | null;
  is_admin: boolean; trial_ends_at: string; paid_until: string | null; suspended: boolean; created_at: string;
}
export interface SellerSettings {
  seller_id: string; pixel_id: string | null; delivery_inside: number; delivery_outside: number; inside_label: string; outside_label: string;
  whatsapp: string | null; default_courier: "steadfast" | "pathao" | null; pathao_mode: "live" | "sandbox"; pathao_store_id: string | null;
  fraud_block_after: number;
}
export interface Product { id: string; seller_id: string; name: string; price: number; compare_price: number | null; image_url: string | null; weight_kg: number; active: boolean; created_at: string; }
export interface Page {
  id: string; seller_id: string; product_id: string | null; slug: string; title: string; template: string | null;
  theme: Theme; sections: Section[]; published: boolean; views: number; created_at: string; updated_at: string;
}
export interface Theme { primary: string; accent: string; bg: string; font?: "bn" | "sans" | "serif"; dark?: boolean }
export interface Section { id: string; type: string; hidden?: boolean; data: Record<string, any> }
export interface Order {
  id: string; order_no: number; seller_id: string; page_id: string | null; product_id: string | null; product_name: string;
  customer_name: string; phone: string; address: string; area: "inside" | "outside"; quantity: number; unit_price: number; subtotal: number;
  delivery_charge: number; total: number; note: string | null; status: string; source: string | null; courier: string | null;
  consignment_id: string | null; tracking_code: string | null; courier_status: string | null; admin_note: string | null; created_at: string; updated_at: string;
}
export interface PublicPage {
  id: string; slug: string; title: string; theme: Theme; sections: Section[];
  product: { id: string; name: string; price: number; compare_price: number | null; image_url: string | null } | null;
  settings: { pixel_id: string | null; delivery_inside: number; delivery_outside: number; inside_label: string; outside_label: string; whatsapp: string | null };
}
