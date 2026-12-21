# Tommy Court

**The internet's arena for unpopular opinions.**

Tommy Court is a community debate experiment built around short, anonymous debates. People post a take, vote **Agree** or **Disagree**, and discuss it during a 21-minute debate window. Tommy's independent verdict is separate from the community vote.

> A four-legged menace who accidentally started a courtroom because he had enough of the nonsense.

## Project status

This repository currently publishes the **frontend source** used by the Tommy Court Cloudflare deployment. The current frontend package connects to an existing Supabase API.

The Supabase Edge Function source and database migrations are **not included yet**. Do not treat this repository as a complete self-hosting package until those current backend files and setup instructions are added and reviewed.

## Repository contents

- `index.html` — single-page frontend.
- `CONTRIBUTING.md` — how to suggest and contribute changes.
- `SECURITY.md` — how to report security issues safely.

The repository's existing MIT `LICENSE` should remain in place.

## Running the frontend

The frontend is a single HTML file. For a local preview, open `index.html` in a browser. Some features require the configured Supabase API and will not work as a standalone offline page.

The supplied frontend currently contains a Supabase **publishable** key for browser use. Publishable keys are designed to be public; never put a Supabase secret/service-role key, database password, or other server secret in this file or in GitHub.

## Deployment

The live site is hosted separately on Cloudflare Workers. Uploading code to this GitHub repository does **not** deploy it and does not change the live site.

Do not create a Cloudflare deployment from this repository until a deployment workflow has been deliberately configured and reviewed.

## Current known limitation

The supplied frontend may show the generic `Court Witness` label for comment authors instead of the persistent alias. This is a known issue and is not claimed as fixed here.

## Community principles

- Roast arguments and behaviour, not a person's identity.
- No harassment, hate, threats, doxxing, or sharing private information.
- Tommy can be questioned too; the mascot is not an authority.

## Contributing

Please read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request. For security concerns, follow [SECURITY.md](SECURITY.md).
