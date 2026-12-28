// Public settings only. Nothing secret belongs in this file:
// the publishable key is designed to be public, and row-level security
// limits what it can read. The Claude and Stripe API keys live only in
// Supabase's secret store.
export const SUPABASE_URL = "https://anyaspeogoyuatqognyu.supabase.co";
export const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_1z2wRPfcOhbIUGHnFZxXyg_ShK84zEv";
export const SITE_URL = "https://app.applyacross.com/";
export const ENVIRONMENT = "live";

// Prices are set on the server (create-checkout). These are for display only.
export const PRICES = {
  pack: { name: "Application Pack", price: "USD 19",
          what: "One CV or resume and one cover letter for one job in one country, with 7 days of edits." },
  pass: { name: "Job Search Pass (30 days)", price: "USD 29",
          what: "30 days of tailored CVs and cover letters (up to 10 sets a day, 100 in total), interview practice and LinkedIn profile text. Does not renew by itself." },
};

// Cloudflare Turnstile (sign-up bot check). The site key is public by design.
// Leave empty until the Turnstile widget exists; the page then skips the check.
// The secret key is never here: it is pasted into Supabase (Authentication, Attack Protection).
export const TURNSTILE_SITE_KEY = "0x4AAAAAAHFxmnQTaaRWff0g";
