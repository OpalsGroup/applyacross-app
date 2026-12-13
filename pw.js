// TEST BUILD ONLY: sign in with a password while the free sign-in email service is limited
// to 2 emails an hour. The owner creates the test user and its password himself in Supabase.
// Remove before go-live (customers sign in by email link).
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "./config.js";
const sb = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
const form = document.getElementById("pw-form");
form?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const msg = document.getElementById("pw-msg");
  msg.textContent = "Signing in…";
  const { error } = await sb.auth.signInWithPassword({
    email: document.getElementById("pw-email").value.trim(),
    password: document.getElementById("pw-pass").value,
  });
  if (error) { msg.textContent = "Could not sign in: " + error.message; return; }
  location.reload();
});
