# Watchlist

A private, ranked queue of movies and series. Filter by your streaming subscriptions and regional viewing options, keep recommendation notes, and switch between comfortable and compact layouts. See the [roadmap](ROADMAP.md).

## Using Watchlist 1.3.1

- **My priorities** is the default queue view. In the full queue, drag the dotted handle to a new position or tier. Release at the line to save, or press Escape to cancel. You can also choose a priority and use the arrows to adjust the position. Other sorts compare across all tiers without changing your saved order. Ratings use the TMDB average, runtime is shortest first, and release year and date added are newest first. Ties follow your priorities. Missing values appear last. Older entries have no recorded addition date. Imports use their import time.
- **Filters** combines maximum length, genre and streaming service with search, title type and Watch tonight. A series uses the first positive TMDB episode length or the latest episode’s runtime when available. Unknown runtimes and genres cannot match those filters. The service filter includes subscription, free and ad-supported listings. Watch tonight restricts subscriptions to your chosen services.
- **Pick for me** opens a random matching title without changing the list. Each High priority title gets three chances, Medium gets two and Low gets one.
- **Recommended by** saves an optional private source that you can search in the queue or history. CSV exports omit sources and notes.

- Choose **Mark watched** and optionally enter a date, a personal rating of one to five stars and a private post-watch note. Confirm with **Move to Watched**. **Undo** restores the queue position.
- In **Watched**, open a movie or series and choose **Log another viewing**. Each viewing keeps its own date, rating and post-watch note. The original private note, priority and recommendation belong to the whole title. Search for a post-watch note to open the matching viewing.
- Use **Viewing** to edit a previous record or **Remove viewing** to delete just that one. With one record left, **Mark unwatched** removes it and returns the title to your queue. **Remove title** deletes the entire entry and its history.
- **Import / export** reads [Letterboxd CSV files](https://letterboxd.com/about/importing-data/) of up to 1,000 rows and 2 MB each. Select Queue or Watched before choosing the file. Review the matches and skipped rows before importing. A movie ID takes precedence over title and year. Without one, only a unique exact title and year match in the search results qualifies. Standard list dates are distinct from viewing dates. Only `WatchedDate` supplies a viewing date.
- The browser parses the file locally. In connected mode it sends film IDs or title queries to Watchlist for TMDB lookup. Imports skip existing titles. Exports include one row per movie with TMDB ID, title, year and the last logged viewing date when available. Ratings, notes, sources and previous viewings stay private. Letterboxd may create diary entries from watched dates.
- TMDB supplies audience scores and age classifications for the selected country when available. Select the poster for a full-screen viewer. Use − and + to zoom, select the percentage to fit, or press Escape to return. The [Letterboxd dots](https://letterboxd.com/about/brand/) link to the film by TMDB ID. The tomato opens a Rotten Tomatoes title search. The icons identify the sources even when no scores are available. Open **MDBList scores and settings** beside the source links. Choose **Connect MDBList** to keep scores across reloads and devices on your Watchlist account. Alternatively, a [personal key](https://mdblist.com/preferences/) stays in memory for this tab until disconnect, reload or sign-out. The browser sends that key and the title ID directly to MDBList. See [MDBList usage and attribution](https://docs.mdblist.com/docs/api_usage).
- Open **Changelog** in the footer to see the running version and release notes.

## Local development

Use **Node.js 26** and **pnpm**. With nvm, run `nvm install` from the repository root to select the version in [.nvmrc](.nvmrc). [Install pnpm](https://pnpm.io/installation) at the version pinned in [package.json](package.json).

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open [Watchlist](http://127.0.0.1:4317/). With all three app settings unset or empty, Watchlist uses sample titles and fictional availability. Changes stay in this browser. This preview mode also applies to production builds. A partial configuration fails.

For a local production build, run `pnpm run build` and then `pnpm start` (port 3000 by default). When changing dependencies, use pnpm and commit [pnpm-lock.yaml](pnpm-lock.yaml) alongside the manifest.

## Connected mode

1. In a fresh Supabase project, apply [the watchlists migration](supabase/migrations/202612220001_watchlists.sql) once. Enable the public Data API and email sign-in. Disable anonymous sign-ins. See [Email sign-in](#email-sign-in) for delivery and template settings.
2. Copy [`.env.example`](.env.example) to `.env` if the file does not exist. Fill in the three settings below and restart Next.js.
3. Sign in by email. Verify a second session can see the saved queue after refresh.

| Setting                    | Purpose                                           |
| -------------------------- | ------------------------------------------------- |
| `SUPABASE_URL`             | Supabase project URL                              |
| `SUPABASE_PUBLISHABLE_KEY` | Public client key starting with `sb_publishable_` |
| `TMDB_TOKEN`               | Server-only TMDB API Read Access Token            |

Only the Supabase URL and publishable key go to the browser. Keep database passwords, privileged keys and alternative TMDB credentials out of the app environment.

### Optional MDBList connection

1. Apply [the connection migration](supabase/migrations/202612230001_mdblist.sql) after the watchlists migration, then apply [per-client storage](supabase/migrations/202612230002_mdblist_clients.sql) before linking accounts.
2. Use the [Watchlist public PKCE registration](https://mdblist.com/developer/apps/1815/) for production. Set `MDBLIST_CLIENT_ID` to its public ID and `MDBLIST_REDIRECT_URI` to `https://mywatchlist.cool/api/mdblist/callback`. No client secret is needed. Other origins require their own registered callback.
3. Set `MDBLIST_ENCRYPTION_KEY` to a stable, environment-specific 32-byte key encoded in Base64. Generate it privately with `openssl rand -base64 32`. Keep it server-side. Replacing it requires users to reconnect.
4. Run `pnpm build` and `pnpm e2e` to exercise simulated consent, renewal and disconnect locally. The production registration accepts only the production callback.

For local sign-in use [Watchlist Local](https://mdblist.com/developer/apps/1816/) with its own public client ID, a separate encryption key and `http://127.0.0.1:4317/api/mdblist/callback` in the ignored `.env.local`. Open the app on that same host and port. Local and production connections are independent, even for the same Watchlist account.

[MDBList authorization](https://api.mdblist.com/docs/authentication/) requires read and write permission. Watchlist only reads ratings for opened titles. The server encrypts tokens before saving them in the account’s own connection row. Disconnect deletes the row and attempts to revoke the refresh token. Check [MDBList preferences](https://mdblist.com/preferences/#api) to revoke access directly if needed.

### Vercel

Use the Next.js preset, Node.js 26 and all three settings above. To use the pinned pnpm version, follow [Vercel’s Corepack instructions](https://vercel.com/docs/builds/configure-a-build#corepack) and set `ENABLE_EXPERIMENTAL_COREPACK=1` in the deployment environments. Check the install log for the selected pnpm version. Connect the GitHub repository to the Vercel project and set the production branch to `main`. Verify a push by matching its GitHub commit to the deployment on the production domain. Review provider terms before public release.

## Email sign-in

Supabase controls what arrives in the email. The default template sends a single-use link. Opening it signs you in where the link opens. A code lets you choose the browser directly.

1. Set the production Site URL in Supabase Auth → URL Configuration. Allow the exact redirect URL `http://127.0.0.1:4317/` for local link testing.
2. If template editing is locked on the Free plan, configure custom SMTP or a Send Email hook, or upgrade the plan. See [Supabase email templates](https://supabase.com/docs/guides/auth/auth-email-templates).
3. For code and link delivery through Supabase templates, copy [sign-in.html](supabase/templates/sign-in.html) into both **Magic link or OTP** and **Confirm sign up**. Use the subject “Sign in to Watchlist”. Deploying the app does not update these templates. Use either the code or the link once per request.

## Development checks

- `pnpm run check` runs Oxlint, formatting checks, route type generation, TypeScript, unit tests and database tests. The database tests run the migration with simulated roles in PGlite.
- `pnpm run format` applies the [Oxlint spacing rule](tooling/spacing.ts) and Oxfmt. The rule adds blank lines after imports and around declarations such as functions, types, classes and exports. During a normal install, Husky sets up a [pre-commit hook](.husky/pre-commit) that checks staged files using [lint-staged](lint-staged.config.ts). Fix issues and restage before committing.
- For browser tests, build with `pnpm run build`. Run `pnpm exec playwright install chromium` once, then `pnpm run e2e`. To use an existing Chrome installation, skip the Chromium download and run `CHROME_CHANNEL=chrome pnpm run e2e` after the build. Playwright starts two local production servers for preview and connected mode. Connected tests use local substitutes for Supabase and TMDB.
- `pnpm run live US` uses `TMDB_TOKEN` from the environment or `.env` to check live TMDB listings. The optional uppercase country code defaults to `US`. The check expects offers and a guide for both _Inception_ and _Game of Thrones_, which may be unavailable in some regions.

Node.js runs the unit tests, database tests and live checks directly from TypeScript. Keep those files compatible with type stripping and use explicit `.ts` extensions for relative imports. Next.js compiles the app and JSX. Run `pnpm run typecheck` for static checks.

## Code layout

- `src/app` contains the App Router layout, dynamic page and authenticated route handlers.
- `src/components` and `src/hooks` contain interactive React components, account state and availability lookups. React Compiler is enabled in [next.config.ts](next.config.ts).
- `src/lib` holds the list model, catalog transformations and browser adapters.
- `src/server` handles configuration, session verification and TMDB requests. Private responses use no-store. The Effect runtime shares a catalog service per server instance. Each request verifies the user and creates its own Supabase client. Only watchlist operations receive that client.
- The catalog caches successful metadata and offer lookups by media type, TMDB ID and country for up to 24 hours, including empty listings. Search results and provider directories skip this cache. Concurrent requests share work with up to four active title lookups. TMDB reads retry a network failure or HTTP 502, 503 or 504 once within a nine-second deadline. Watchlist writes use version checks with no automatic retry.
- Zod schemas in `src/lib/model.ts` and `src/lib/catalog.ts` define the types used by the Effect services. Keep Effect imports on the server and in tests.
