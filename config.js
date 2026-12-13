// Public settings only. Nothing secret belongs in this file:
// the publishable key is designed to be public, and row-level security
// limits what it can read. The Claude and Paddle API keys live only in
// Supabase's secret store.
export const SUPABASE_URL = "https://anyaspeogoyuatqognyu.supabase.co";
export const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_1z2wRPfcOhbIUGHnFZxXyg_ShK84zEv";
export const SITE_URL = "https://opalsgroup.github.io/applyacross-app/";
export const ENVIRONMENT = "sandbox";

// Paddle SANDBOX (test mode). The client-side token is designed to be public
// (Paddle: "safe to expose in frontend code"); it can only open checkouts.
export const PADDLE_ENV = "sandbox";
export const PADDLE_CLIENT_TOKEN = "test_3a3e09cff96921ab5c4437b9b61";
export const PRICES = {
  pack: { id: "pri_01m9dgvneyyry16b8jn1fqgh91", name: "Application Pack", price: "USD 19",
          what: "One CV or resume and one cover letter for one job in one country, with 7 days of edits." },
  pass: { id: "pri_01m9dgx7b40fzpac0ryammbnke", name: "Job Search Pass (30 days)", price: "USD 29",
          what: "30 days of tailored CVs and cover letters (up to 10 sets a day, 100 in total), interview practice and LinkedIn profile text. Does not renew by itself." },
};
