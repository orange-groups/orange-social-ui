# Home feed UI

Sign in and visit `/home`. The landing page remains at `/`.

The member shell uses three columns on desktop, a chat shortcut at 1050px and below, and bottom navigation at 760px and below. Appearance preferences and sign out are available from the account menu on mobile.

The friends feed, stories, publishing, reactions, comments and contacts use their existing API clients. Save a post from the feed, a profile or the post detail view to keep a snapshot in `/saved`. Search by author or text, filter by media, undo a removal or open the original post for current details.

Quick chat and `/chat?user=<id>` share drafts and preview messages per contact. Select a friend, or try messaging yourself when the list is empty. Enter adds a preview message; Shift+Enter inserts a newline. No chat API or socket is used.

Saved posts and conversations stay in memory across member routes. Reloading, leaving the member shell or switching accounts clears them.

Translations: `src/i18n/locales/{vi,en}/{home,social,activity,people}.json`.
Validation: `npm run lint`, `npm run check:locales`, `npm run build`.
