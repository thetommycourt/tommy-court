# Tommy Court Supabase backend

This repository contains the Supabase Edge Function and a database migration reconstructed from the project's December 2026 schema exports.

## Files
- `supabase/functions/tommy-api/index.ts` — HTTP API for the debate feed, case creation, voting, comments, aliases, and Tommy's rule-based verdict.
- `supabase/migrations/20261222000000_initial_schema.sql` — creates the four application tables, observed constraints and indexes, enables RLS, and limits direct table access to the server-side service role.

## Fresh-project setup
1. Create a new Supabase project.
2. Open **SQL Editor** and run the migration file above in that new project.
3. Configure the Edge Function secrets listed below.
4. Deploy `supabase/functions/tommy-api/index.ts` as the `tommy-api` Edge Function.
5. Test the API before connecting a public frontend.

**Important:** The migration is intended for a new/empty project only. It is not an upgrade script. Do not run it on the existing production database; it creates tables and will conflict with tables that already exist.

## Required Supabase environment secrets
Configure these in Supabase Edge Function secrets settings. Never commit actual secret values to GitHub.
- `SUPABASE_URL`
- `SUPABASE_SECRET_KEYS` (the function reads the `default` key from this JSON)
- `SUPABASE_SERVICE_ROLE_KEY` (legacy fallback used by this source)

The function uses a server-side admin key. Do not expose that key in browser code, screenshots, issues, or commits.

## Behavior represented by the current backend source
- Vote choices are `Agree` and `Disagree`.
- Comments are rejected when the debate is not open or its expiry time has passed.
- Comment rate limit: 8 comments per visitor per 10 minutes.
- The source includes case-creation limits and feed-triggered expiry/verdict handling.

## Schema reconstruction note
The migration was assembled from exported column definitions plus the available constraints and index definitions. The exports did not include the complete RLS policy catalogue, triggers, functions, or every project-level setting. The migration therefore deliberately enables RLS and removes direct `anon`/`authenticated` table grants, but does not invent additional policies or database triggers. Review and test on a separate Supabase project before treating this as a fully reproducible deployment.

## Deployment caution
Uploading source to GitHub does not deploy or change the live Supabase function. Do not redeploy production merely because this file was added to the repository.
