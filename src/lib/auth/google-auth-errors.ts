export const GOOGLE_AUTH_ERROR_CODES = [
  "google_failed",
  "google_cancelled",
  "google_session_expired",
  "google_exchange_failed",
  "google_email_unverified",
  "google_account_create_failed",
  "account_not_provisioned",
] as const;

export type GoogleAuthErrorCode = (typeof GOOGLE_AUTH_ERROR_CODES)[number];

const MESSAGES: Record<GoogleAuthErrorCode, string> = {
  google_failed: "Google sign-in did not complete. Please try again.",
  google_cancelled: "Google sign-in was cancelled. You can try again whenever you’re ready.",
  google_session_expired:
    "Your Google sign-in session expired or the browser blocked sign-in cookies. Close extra login tabs, then try again from this page.",
  google_exchange_failed:
    "We couldn’t finish verifying your Google account. Please try signing in with Google again.",
  google_email_unverified:
    "Your Google email must be verified before you can sign in. Verify it in Google, then try again.",
  google_account_create_failed:
    "We couldn’t create your consumer account. Please try again, or contact support if this keeps happening.",
  account_not_provisioned:
    "Your account has not been provisioned. Contact your administrator.",
};

export function is_google_auth_error_code(value: string): value is GoogleAuthErrorCode {
  return (GOOGLE_AUTH_ERROR_CODES as readonly string[]).includes(value);
}

export function google_auth_error_message(code: string | null | undefined) {
  if (!code || !is_google_auth_error_code(code)) return null;
  return MESSAGES[code];
}
