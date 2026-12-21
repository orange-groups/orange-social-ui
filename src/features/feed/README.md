# Home feed

While the session is unknown or absent, `/home` reads `/public/posts` in newest-first order. Guest detail and profile use `/public/posts/:postId` and `/public/profile/:userId`; managed media URLs use `/media/public/assets/:id/content`. A restored account replaces this layout and loads its own authorized data. Reactions and comments take a guest to login with the original post as the return destination.

`FeedPagination` observes the load-more button on the visible feed, leaving manual loading available when observation is unsupported or a page needs retrying. The Friends feed starts on first selection. A successful home publication appears at the top of For You and is deduplicated by ID against in-flight and later pages. A manual refresh starts a new server-ranked session.

`/home` uses the real post, story, friends and recommendation APIs. No demo feed provider is mounted. `/chat` and profile message links use the shared account-bound chat connection and REST recovery.

Friends and For You retain separate pagination and scroll positions while switching tabs. Ranked fallback is server-declared; a page error retains previously loaded pages, and HTTP 409 requests explicit refresh. Relationship changes recheck displayed posts in batches of up to 50 without changing the ranking cursor or displayed order. Background discovery announces new posts or recommendations without inserting them above the reader. Private recommendation hides have an explicit undo action, which refreshes with current authorization.

Protected attachments are fetched as authenticated API-origin blobs, with cancellation and URL revocation. Legacy public attachments are only displayed on public posts. Post/story uploads use reusable request IDs and owned managed assets; partial retries preserve completed uploads. Post editing sends retained media IDs, new asset IDs and exact final `mediaOrder`.

Story viewing rechecks permission every15 seconds and on visibility changes, expires locally at the server timestamp, and records a view only after image load while visible and focused. The server enforces current permission/expiry independently. Only owners can list viewers or delete a story. Create accepts one managed image with friends/only-me audience.

Chat uses the backend's WebSocket-only `/chat` namespace and `auth.token`. REST remains authoritative for history, send retries, selected peer summaries and read markers; reconnect drains missing sequence-ordered messages. Selected older conversations refresh independently of the first list page. Incoming messages are indicated without changing scroll; read markers follow fully visible messages in a focused active tab. Socket listeners/timers and pending account requests are cleaned up on unmount/account change. Drafts are memory-only and account-scoped.

Validation: `npm run build`, `npm run lint`, `npm run check:locales`. The QA worker owns automated tests and full acceptance reporting. Provider storage is fixture-backed during local browser/HTTP verification; live provider deployment and all-UC acceptance require separate evidence.
