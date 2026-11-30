# Browser direct media uploads

Post/story attachment hooks retain their request IDs, validation, order, cancellation and claim behavior. `uploadAsset(file, purpose, requestId, signal)` now supports post, story, avatar and cover and uses the agreed backend protocol:

1. Authenticated `POST /media/assets/prepare` JSON `{requestId,purpose,type,bytes}`. Type comes from file MIME after existing UI validation. A ready `{asset}` skips provider upload and completion.
2. Otherwise POST native FormData containing the returned fields and local `file` to the returned Cloudinary URL. The helper permits only HTTPS `api.cloudinary.com/v1_1/<cloud>/(image|video)/upload`, with resource type matching the file, no credentials/port/query/fragment, and rejects redirects. It uses native fetch with `credentials: 'omit'`, no Authorization header and no app API client.
3. Authenticated `POST /media/assets/:id/complete` JSON `{}` returns the authoritative MediaAsset. Provider response bodies, URLs and metadata are never submitted as proof. Completion is attempted even when the provider response fails or is lost. Abort stops subsequent phases.
4. Post/story use existing claims. Avatar/cover attach via existing profile POST paths with JSON `{assetId}`. Their DELETE routes are unchanged.

Prepare retries reuse the original request ID. Successful provider HTTP outcomes are retained in a WeakMap keyed by File/purpose/request ID and checked against the fresh server reservation ID; a retry after failed completion skips resending the file. Lost/failed provider responses still attempt completion; a later retry may resend the same signed reservation and completion resolves overwrite refusal. Profile request IDs also remain only in memory, keyed by selected File and purpose. Signed fields never enter persistent storage or logs. Every retry first authenticates prepare; cached outcomes never authorize a claim or bypass account ownership checks.

The same account-scoped AbortSignal crosses prepare, provider upload, completion and profile attachment. Existing hooks suppress stale account results. Backend/provider failures, including 503, never fall back to multipart. Legacy multipart API compatibility helpers may remain unused; all current browser upload call sites use managed uploads.

Validation: `npm run build`, `npm run lint`, `npm run check:locales`. Provider and remote database calls are excluded from local verification. QA owns tests for signed-upload isolation, response-loss recovery, retries, cancellation and profile JSON claims.

Protocol authority: backend `docs/DIRECT_UPLOAD_CONTRACT.md`. Provider references: [authentication signatures](https://cloudinary.com/documentation/authentication_signatures) and [Upload API reference](https://cloudinary.com/documentation/image_upload_api_reference).
