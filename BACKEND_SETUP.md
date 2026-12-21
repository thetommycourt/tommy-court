# Tommy Court Supabase backend

This folder contains the Supabase Edge Function source downloaded from the
`tommy-api` function in the Tommy Court Supabase project.

## Function
- `supabase/functions/tommy-api/index.ts` — HTTP API for the debate feed,
  case creation, voting, comments, aliases, and Tommy's rule-based verdict.

## Required Supabase environment secrets
Configure these in Supabase Edge Function secrets settings. Never commit actual
secret values to GitHub.
- `SUPABASE_URL`
- `SUPABASE_SECRET_KEYS` (the function reads the `default` key from this JSON)
- `SUPABASE_SERVICE_ROLE_KEY` (legacy fallback used by this source)

The function uses a server-side admin key. Do not expose that key in browser
code, screenshots, issues, or commits.

## Behavior verified in this downloaded source
- Vote choices are `Agree` and `Disagree`.
- Comments are rejected when the debate is not open or its expiry time has passed.
- Comment rate limit: 8 comments per visitor per 10 minutes.
- The source also includes case-creation limits and feed-triggered expiry/verdict handling.

## Database setup
The Supabase download contained `index.ts` only. It did not include migration
files or a schema export. The function expects the existing `cases`, `votes`,
`comments`, and `court_aliases` tables and their columns/constraints.

Before deploying a fresh instance, obtain and review the actual database
schema/migrations from Supabase. This source file alone does not create the
database.

## Deployment caution
Uploading this source to GitHub does not deploy or change the live Supabase
function. Review and test changes before deploying. Do not redeploy merely
because this file was added to the repository.
