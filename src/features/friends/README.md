# Friend relationship actions

The existing shared API client owns authentication and response envelopes. Friend API functions use the backend contracts in `orange-social-be/src/modules/friends`: reject is `POST /friends/requests/:requestId/reject`, unfriend is `DELETE /friends/:userId`.

Incoming lists, search results and public profiles expose accept/reject; friend lists, search results and public profiles expose unfriend. Unfriend uses the native browser confirmation dialog (keyboard and assistive technology support); cancelling does not submit a mutation. Mutations retain the existing state on ordinary failures and refresh authoritative state on 404/409 conflicts. A dismissible alert in the app shell survives view reloads and displays the server reason as plain React text with a localized fallback. Pending actions cannot submit twice.

Following is independent of friendship and messaging. A member can follow or unfollow from another user's profile (`PUT`/`DELETE /follows/:userId`), and can unfollow from `/friends?view=following` (`GET /follows`). Guest follow links return to the original profile after login. The server returns the updated follow state and profile counts; a separate change signal refreshes other tabs without restarting For You.

Friend invitations, follows, posts, reactions, comments, replies and chat show a countdown for HTTP 429 with a numeric `Retry-After`. The UI keeps the draft and leaves retry under the user's control.

`relationship-store.ts` provides a revision signal following the existing session store pattern. Successful friend mutations and stale-state conflicts invalidate friends, requests, search relationships, profile counts, notifications, feed and post detail. BroadcastChannel propagates local-tab changes. Visible-page focus and a 45-second visible-page poll recheck changes from another device; there is no new backend realtime contract. Subscriptions, channels, timers and requests clean up on unmount.

Profile and post-detail results are keyed by target ID plus relationship revision, so changing the route target immediately masks previous content. Views hide previous relationship data and friends-only content while a new revision loads, including when refresh fails. Public profile reload unmounts its posts section, so author posts reload against current permissions. Feed pagination is replaced on refresh and aborted pages cannot append stale posts. Notifications remain history links to current lists/profiles; they do not directly accept old request IDs.

Validation commands: `npm run build`, `npm run lint`, `npm run check:locales`. Browser/backend acceptance should cover cancelled/confirmed unfriend, failed writes, repeat rejection, stale accept after unfriend, resend/cooldown responses, multiple tabs/devices and loss of friends-only post visibility. Client refresh behavior supplements server authorization; backend persistence and concurrency checks belong to the backend worker.
