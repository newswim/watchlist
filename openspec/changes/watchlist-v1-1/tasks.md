## 1. Library
- [x] 1.1 Add versioned commands, history, date editing, undo and rewatch.
- [x] 1.2 Add film links and safe CSV preview, import and export.
- [x] 1.3 Show ratings and source attribution with graceful fallback.
- [x] 1.4 Add version and changelog to the footer.
## 2. Release
- [x] 2.1 Exercise the model, connected routes, browser journeys and production build.
- [x] 2.2 Verify the release at the production domain.

## Release evidence

- A clean checkout of `1a065a3` passed the frozen pnpm install, static checks, 10 Node tests, a production build and 22 Chrome tests. Connected browser tests use local fixtures.
- The push to main triggered a successful GitHub deployment check. Vercel assigned the same commit to mywatchlist.cool. A mobile Chrome session reached the email form and opened and dismissed the v1.1.0 changelog. Anonymous title metadata requests returned HTTP 401. The www redirect preserved the query string with HTTP 308.
- The local resolver still returned Namecheap during verification. The custom-domain test used a public DNS answer in an isolated browser. The Vercel alias also passed without overriding resolution.
- Live TMDB lookups verified US and GB certifications and audience averages. Personal MDBList requests were tested with intercepted responses, including rate limiting and retry. No personal key, email delivery or production account writes were used in this check.
