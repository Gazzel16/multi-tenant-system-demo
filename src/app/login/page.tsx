import { AuthForm } from "@/components/auth/auth-form";
import { google_auth_error_message } from "@/lib/auth/google-auth-errors";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ auth_error?: string | string[] }>;
}) {
  const { auth_error } = await searchParams;
  const code = Array.isArray(auth_error) ? auth_error[0] : auth_error;
  const initialAccessDenied = code === "account_not_provisioned";
  const initialError = initialAccessDenied
    ? null
    : google_auth_error_message(code);
  return (
    <AuthForm
      initialError={initialError}
      initialAccessDenied={initialAccessDenied}
    />
  );
}
