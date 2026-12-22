# Watchlist

A private, ranked queue of movies and series. Filter by your streaming subscriptions and regional viewing options, keep recommendation notes, and switch between comfortable and compact layouts. See the [roadmap](ROADMAP.md).

## Local development

Use Node.js 26 and npm. With nvm, run `nvm install` to select the project version. Run `npm ci` and `npm run dev`, then open [Watchlist](http://127.0.0.1:4317). The dev script sets the local port explicitly. For a production build, run `npm run build` then `npm start` (port 3000 by default).

With all three app settings absent, the local preview uses sample titles and fictional availability. Changes stay in the browser. An incomplete configuration fails instead of silently showing sample data.

## Connected mode

1. In a fresh Supabase project, apply [the watchlists migration](supabase/migrations/202612220001_watchlists.sql) once. Enable the public Data API and email sign-in. Disable anonymous sign-ins. See [Email sign-in](#email-sign-in) for delivery and template settings.
2. Copy `.env.example` to `.env` if the file does not exist. Fill in the three settings below and restart Next.js.
3. Sign in by email. Verify a second session can see the saved queue after refresh.

| Setting                    | Purpose                                           |
| -------------------------- | ------------------------------------------------- |
| `SUPABASE_URL`             | Supabase project URL                              |
| `SUPABASE_PUBLISHABLE_KEY` | Public client key starting with `sb_publishable_` |
| `TMDB_TOKEN`               | Server-only TMDB API Read Access Token            |

Only the Supabase URL and publishable key go to the browser. Keep database passwords, privileged keys and alternative TMDB credentials out of the app environment. For Vercel, use the Next.js preset, Node.js 26 and the three settings above. Configure the intended site URL in Supabase Auth. Review provider terms before public release.

## Email sign-in

Supabase controls what arrives in the email. The default template sends a single-use link. Opening it signs you in where the link opens. A code lets you choose the browser directly.

For both options, set the **Magic link or OTP** and **Confirm sign up** templates to [sign-in.html](supabase/templates/sign-in.html) with the subject “Sign in to Watchlist”. Use either the code or the link once per request. The template is stored here for reference and must be configured separately in Supabase. [New free projects using built-in email delivery](https://supabase.com/changelog/46599-changes-to-email-template-customisation-on-free-tier) need custom SMTP or a paid plan to edit templates. Set the production Site URL in Auth → URL Configuration and allow the exact local development URL `http://127.0.0.1:4317/` for local link testing.

## Development checks

- `npm run check` runs Oxlint, Oxfmt checks, route type generation, TypeScript and the unit and database tests.
- `npm run format` runs the [Oxlint spacing rule](tooling/spacing.mjs) and Oxfmt. The rule adds blank lines after imports and around functions, types, classes and exports. Oxfmt alone preserves existing spacing. Husky installs a pre-commit hook on `npm ci` or `npm install`. It checks staged code with Oxfmt and Oxlint, including declaration spacing, and checks formatting on staged configuration and documentation. Fix issues and restage before committing.
- `npm run build` then `npx playwright install chromium` and `npm run e2e` runs browser tests against two local Next.js production servers. To use installed Chrome, run `CHROME_CHANNEL=chrome npm run e2e`. The connected test substitutes local Supabase and TMDB responses. The database tests run the SQL migration with simulated roles in PGlite.
- `npm run live -- US` checks live TMDB movie and series listings using the token from `.env`. Substitute another supported two-letter country code as needed.

## Code layout

- `src/app` contains the App Router layout, dynamic page and authenticated route handlers.
- `src/components` and `src/hooks` contain interactive React components, account state and availability lookups. React Compiler is enabled in [next.config.ts](next.config.ts).
- `src/lib` holds the list model, catalog transformations and browser adapters.
- `src/server` handles configuration, session verification and TMDB requests. Private responses use no-store. The in-memory provider cache is per server instance.
