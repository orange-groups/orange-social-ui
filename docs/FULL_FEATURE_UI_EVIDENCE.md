# Full frontend handoff

> Historical results from the November build. Stories have since been removed. See the [current feed and chat behavior](../src/features/feed/README.md).

Worker 2, 2026-11-30. Frontend production/docs only. Existing G1 and G2/G3/G4 commits are retained. Implementation is committed; this document does not substitute frontend smoke checks for every UC/CROSS acceptance case. Backend/QA own the full server evidence matrix in `orange-social-be/docs/FULL_VERIFICATION.md`.

| UC | Frontend implementation | Evidence / practical limit |
| --- | --- | --- |
| FRIEND-01…04 / G1 | Existing relationship actions and cross-tab invalidation retained | Supervisor integration checks retained; no new worker2 G1 claim |
| POST-01…03,05 | Revision editor, conflict draft/rebase, confirmed delete, direct per-post external-store subscription | Supervisor compiled-browser edit updates visible text immediately without reload/HMR; snapshot edit/delete/count and account tests pass |
| POST-04 | Managed retained/new attachments with arbitrary `mediaOrder` | QA managed-media tests pass; provider storage fixture-backed |
| COMMENT-01…08 | Existing committed roots/replies, author/owner edit/delete, tombstone, revision conflicts, persisted reply-target labels, retry IDs | Prior QA HTTP/PG and supervisor browser evidence; final server matrix owns per-case coverage |
| SAVE-01…05 | Private backend saved list/search, unavailable rows, account-scoped mutation state | Saved/draft account regression passes; supervisor integrated evidence retained |
| MEDIA-01…04,07 | UI type/count/size validation, retryable uploads, cancellation, public avatar/cover remove, authenticated protected blobs | 4 managed-media +4 foundation checks pass; source checks pass. Provider quota/decode/authorization are server responsibilities |
| MEDIA-05…06 | Internal cleanup has no frontend/admin route | Backend worker owns CLI/leases/attach races; no frontend cleanup claim |
| CHAT-01…09 | Real list/open/history/send/retry/read, sequence recovery, selected-peer summaries, WebSocket-only account lifecycle, typing/presence, new-message indication | Actual compiled Alice UI Connected/typing/online; row12 selected; after11 newer peer conversations, Bob read+unfriend updates read receipt and disables compose while retaining history. Hook/account/socket-config regressions pass |
| STORY-01…06 | Real grouped active strip, managed create, permission-rechecked viewer/navigation, displayed/focused view gating, owner viewers/delete, expiry | Supervisor compiled browser create/image/caption, owner0/selfexcluded, confirmed delete/strip removal pass. QA focused-view regression passes. Active modal eagerly loads image; blob decode verified locally |
| FEED-01…07 | Separate cached Friends/ForYou pagination and scroll, stable ranked/fallback status, explicit409 refresh, current permission checks, hide/undo, background new-content notices | Supervisor healthy ranked10+4 unique/stable; Friends7Bob/noCarol; mode switch preserves14; hide and undo pass. Own compiled UI independently appends14unique/hides/restores |

## CROSS boundaries

| CROSS | Frontend handling and evidence boundary |
| --- | --- |
| 01 | Saved unavailable rows; relationship invalidation rechecks feed/profile/detail/media. Server acceptance matrix owns concurrent authorization evidence |
| 02 | Comment drafts survive rejected writes; server permission determines acceptance |
| 03 | Deleted snapshots update cards; counts patch latest snapshot. Server matrix owns post-delete/interact race evidence |
| 04 | Same chat send uses stable requestId; socket/history merge by persistent message ID |
| 05 | Selected summary rechecks current canSend and disables compose; actual compiled older-conversation unfriend test passed |
| 06 | Story expiry timer and periodic permission checks remove viewer content; server/media authorization enforces DB expiry |
| 07 | Failed edit retains selections/upload IDs for retry; server rollback and cleanup own durable attachment integrity |
| 08 | Account-keyed shell, abort guards, private drafts/saved/post snapshots; Node regressions cover stale account results |
| 09 | Existing neutral unavailable notification targets retained; server redaction verified by QA |
| 10 | No client cleanup entry point; server lease/attachment concurrency acceptance belongs backend/QA |
| 11 | Displayed feed permission rechecks retain order/cursor; server revalidates each served ranked page |
| 12 | Page errors remain errors; no fake empty/end state. Relationship refresh masks stale private pages until revalidation |

## Checks and known verification gaps

Latest source: `npm run build`, `npm run lint`, `npm run check:locales`, `git diff --check` pass. Locales:252social/108home, theme parity67. Build retains existing large-chunk warning.

Worker2 reran QA-owned tests against this worktree: original13/13 pass. Latest expanded suite20/21 passes; the feed regression lacks `setInterval`/`clearInterval`/document globals now that recommendation polling executes (previously only Friends polled). QA was notified; this is a harness update pending, not an observed browser failure. No QA files edited by worker2. Supervisor independently reports integrated frontend20/20, backend unit78/78 and e2e190/190 in22 suites with both isolated-PG flags enabled/no skips.

Full production-provider verification was not performed. Backend cleanup concurrency specifics remain governed by the final QA matrix, rather than inferred from UI behavior. Own local browser API4331/frontend5173 used isolated schema `full_qa_1374ba3f71404c7495dd8f9012e16050` and fixture storage. Own API/preview were stopped after checks. Shared localhost cookies are not port-scoped; the earlier supervisor reload401 was fixture-cookie interference. Supervisor subsequently verified refresh200 and full reload restoring authentication. No production/session-policy defect inferred.
