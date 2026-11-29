## Google login

Google sign-in uses OAuth 2.0 + PKCE directly against Google. The app matches the verified Google email to a provisioned `user` row. Public signup stays disabled: accounts are created by the seed or protected users API.

## Flow

```text
Browser → POST /api/auth/google → Google consent → GET /api/auth/google/callback → Dashboard
```

| Setting | Local development | Production |
| --- | --- | --- |
| Google: Authorized JavaScript origins | `http://localhost:3000` | `https://YOUR_APP_DOMAIN` |
| Google: Authorized redirect URIs | `http://localhost:3000/api/auth/google/callback` | `https://YOUR_APP_DOMAIN/api/auth/google/callback` |
| App `APP_ORIGIN` | `http://localhost:3000` | `https://YOUR_APP_DOMAIN` |

## Configuration

1. Open [Google Auth Platform](https://console.cloud.google.com/auth/overview) and create a **Web application** OAuth client.
2. Add the origin and redirect URI from the table above.
3. Put credentials in `.env`:

```dotenv
GOOGLE_CLIENT_ID="YOUR_CLIENT_ID.apps.googleusercontent.com"
GOOGLE_CLIENT_SECRET="YOUR_GOOGLE_CLIENT_SECRET"
APP_ORIGIN="http://localhost:3000"
```

Keep the client secret server-side only. Never prefix it with `NEXT_PUBLIC_`.

## Provisioning

New Google sign-ins create a consumer account automatically and assign the global `consumer` role. Existing emails keep their current roles. Staff accounts can still be created by seed or the protected users API.

## Callback errors

Failed Google callbacks redirect to `/login?auth_error=...` with a user-friendly message. Check the API terminal for the matching detailed log (`Google token exchange failed`, `OAuth cookie/state mismatch`, `consumer account create failed`, and so on).
