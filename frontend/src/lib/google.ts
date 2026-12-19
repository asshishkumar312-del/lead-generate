import { signInWithGoogle, type AuthOptions } from "./api";
import { safeNext } from "./safeNext";

/** Continue with Google: we leave for Google's page and come back to /login/google with a one-time code. */
const PENDING_KEY = "leads_google_sign_in";

interface Pending {
  state: string;
  nonce: string;
  verifier: string;
  next: string;
  confirm: boolean;
}

function base64url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

const random = () => base64url(crypto.getRandomValues(new Uint8Array(32)));

export async function startGoogle(options: AuthOptions, next: string, confirmEmail?: string): Promise<void> {
  const pending: Pending = { state: random(), nonce: random(), verifier: random(), next, confirm: Boolean(confirmEmail) };
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(pending.verifier));
  window.sessionStorage.setItem(PENDING_KEY, JSON.stringify(pending));
  const params = new URLSearchParams({
    client_id: options.google_client_id ?? "",
    redirect_uri: options.google_redirect_uri ?? "",
    response_type: "code",
    scope: "openid email profile",
    state: pending.state,
    nonce: pending.nonce,
    code_challenge: base64url(new Uint8Array(digest)),
    code_challenge_method: "S256",
    ...(confirmEmail ? { login_hint: confirmEmail } : { prompt: "select_account" }),
  });
  window.location.assign(`https://accounts.google.com/o/oauth2/v2/auth?${params}`);
}

export class GoogleCancelled extends Error {}

/** Finishes the sign-in after Google sends the visitor back. */
export async function finishGoogle(search: string): Promise<{ next: string; passwordRemoved: boolean }> {
  const params = new URLSearchParams(search);
  const raw = window.sessionStorage.getItem(PENDING_KEY);
  window.sessionStorage.removeItem(PENDING_KEY);
  if (params.get("error")) throw new GoogleCancelled("You did not finish signing in with Google.");
  const pending = raw ? (JSON.parse(raw) as Pending) : null;
  const code = params.get("code");
  if (!pending || !code || params.get("state") !== pending.state) {
    throw new Error("This Google sign-in was not started in this tab, or it was already used. Please try again.");
  }
  const res = await signInWithGoogle({ code, verifier: pending.verifier, nonce: pending.nonce, confirm: pending.confirm });
  return { next: safeNext(pending.next), passwordRemoved: res.password_removed };
}
