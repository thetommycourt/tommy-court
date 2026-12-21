# Security policy

## Reporting a vulnerability

Please do not publish exploitable security details in a public issue. Contact the repository owner privately through GitHub's profile/contact options and include a concise description and reproduction steps.

## Secrets and sensitive data

- Never commit Supabase secret keys, service-role keys, database passwords, access tokens, or `.env` files.
- The browser frontend may contain a Supabase publishable key; this is intended for public client use and must be protected by correct server-side authorization and database policies.
- Do not share production user data, private messages, or personal information in issues or pull requests.
- If a secret is accidentally committed, treat it as compromised and rotate it immediately. Removing it from a later commit does not make it safe again.
