# Home feed UI

Sign in and visit `/home`. The landing page remains at `/`.

The member shell uses three columns on desktop, a chat shortcut at 1050px and below, and bottom navigation at 760px and below. Appearance preferences and sign out are available from the account menu on mobile.

The friends feed, stories, publishing, reactions, comments and contacts use their existing API clients. `/saved` still uses preview data.

Quick chat uses the loaded friends list. Select a contact, or try messaging yourself when the list is empty. Enter adds a preview message; Shift+Enter inserts a newline. Drafts and messages are per contact in React state, disappear on leaving `/home`, and are never sent to a chat API or socket.

Translations: `src/i18n/locales/{vi,en}/{home,social}.json`.
Validation: `npm run lint`, `npm run check:locales`, `npm run build`.
