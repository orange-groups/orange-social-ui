# Home feed

While the session is unknown or absent, `/home` reads `/public/posts` in newest-first order. Guest detail and profile use `/public/posts/:postId` and `/public/profile/:userId`; managed media URLs use `/media/public/assets/:id/content`. A restored account replaces this layout and loads its own authorized data. Reactions and comments take a guest to login with the original post as the return destination.

`HomeFeedProvider` lives in the account or guest layout above the route outlet. It keeps the selected tab, ordered posts, next cursor and reading position in memory when navigating to a profile, post, chat or another page in that layout. The post components unmount. Returning restores the visible post and its viewport offset, with a scroll offset fallback. Reloading the document, changing accounts or leaving the layout clears the feed cache.

`FeedPagination` requests the next page when the reader scrolls down within 280px of the load-more button. Each new page requires another scroll or a button press. Short lists and retries keep the manual button. Switching tabs or leaving Home cancels in-flight requests. Cached pages are reused on return. Home and profile publications prepend to an existing For You feed and are deduplicated by ID. A manual refresh starts a new server-ranked session.

`/home` uses the real post, friends and recommendation APIs. No demo feed provider is mounted. `/chat` and profile message links use the shared account-bound chat connection and REST recovery.

Friends and Following load on first selection. Following reads `/feed/following` and shows only public personal posts by followed accounts, including followed friends. A follow change invalidates Following only. A friendship change reloads Friends on its next activation and rechecks the existing For You order. Both changes propagate across browser tabs.

No timeline polls for new pages. On pagination at least 45 seconds after the last check, `POST /posts/changes` (guest: `/public/posts/changes`) rechecks cached IDs and versions in batches of 50. Merge counters and edits by ID and drop omitted posts. Remote edits and deletions can remain visible until the next check or refresh. Deploy these endpoints before the UI. Saved flags have a separate 45-second cache; remounted private media still needs authorization.

Returning to a cached For You tab checks `/feed/recommended/:sessionId/updates` once and offers to show new posts without changing the current order. Ranked fallback is server-declared. A page error retains previously loaded pages, and HTTP 409 on an expired recommendation cursor asks for explicit refresh. Undoing a recommendation hide refreshes with current authorization.

Protected attachments are fetched as authenticated API-origin blobs, with cancellation and URL revocation. Legacy public attachments are only displayed on public posts. Post uploads use reusable request IDs and owned managed assets; partial retries preserve completed uploads. Post editing sends retained media IDs, new asset IDs and exact final `mediaOrder`.

Post galleries fit within the post column, capped at 720px wide and the smaller of 560px or 68svh high. Single images retain their original ratio. Albums crop thumbnails to the grid. Opening a photo shows the full image with keyboard and swipe navigation.

Desktop quick chat docks at the bottom right. On the messages page, the thread sits to the right of the conversation list and opens full screen on phones. Emoji and quick likes are text messages using the same delivery and retry rules.

Chat uses the backend's WebSocket-only `/chat` namespace and `auth.token`. REST remains authoritative for history, send retries, selected peer summaries and read markers; reconnect drains missing sequence-ordered messages. Selected older conversations refresh independently of the first list page. The thread follows new messages at the bottom and shows a jump button while reading older history. Read markers require a focused active tab and a fully visible message, or its visible end if the message exceeds the viewport height. Enter sends, Shift+Enter adds a line. Drafts are memory-only and account-scoped. The Recent and Friends tabs search loaded names, including Vietnamese without diacritics.

Validation: `npm run build`, `npm run lint`, `npm run check:locales`. The QA worker owns automated tests and full acceptance reporting. Provider storage is fixture-backed during local browser/HTTP verification; live provider deployment and all-UC acceptance require separate evidence.
