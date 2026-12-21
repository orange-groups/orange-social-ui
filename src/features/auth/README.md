# Authentication

Start with `npm run dev` and open `/login`. Login, registration and password recovery use `POST /auth/login`, `POST /auth/regis`, `POST /auth/forgot-password` and `POST /auth/reset-password`.

## Session (login, F5, logout)

| Piece | Where |
| --- | --- |
| Access token (15 min) | Memory only, in `src/lib/api-client.ts`. Never in localStorage. |
| Refresh token (1 day) | httpOnly cookie set by the backend, sent only to `/auth/*`. JS cannot read it. |
| User + status | `session.store.ts` (`useSession()`): `checking` → `authenticated` / `guest` / `unavailable`. |
| F5 | `useRestoreSession()` in the router calls `POST /auth/refresh` on load; protected pages show "checking session" until it answers. |
| Expired access token | `apiRequest` gets a 401, calls `/auth/refresh` once (shared by parallel requests), retries the request. |
| Route guards | `ProtectedRoute` sends guests on member-only routes to `/login`. `GuestRoute` returns a signed-in user to the requested internal route or `/home`. Public reading does not wait for the session. |
| Logout | `useLogout()` → `POST /auth/logout`, clears memory, goes to `/login`. |

## Routes

| Route | UI |
| --- | --- |
| `/` | Landing page |
| `/home`, `/posts/:postId`, `/profile/:userId` | Public reading or account-specific content |
| `/login` | Sign in, register link, password recovery link |
| `/register` | Full name, email, password, password confirmation |
| `/forgot-password` | Email form and return-to-login link |
| `/check-email`, `/reset-password` | Recovery instructions and password reset |
| `/verify-email` | Signed-in accounts can verify their email or request a new code here. |
| `/preview` | Explicit preview result and links to retry each flow |
| Other paths | Localized not-found page |

React Router handles navigation and browser Back/Forward. Refresh and direct URLs work with Vite; production hosting must rewrite unknown paths to `index.html`.

After registration the UI requests `POST /auth/verify-email/request` once and opens `/verify-email`. Reloading the form does not send a second email. The user can defer verification and return from `/profile`. Only `POST /auth/verify-email` with the six-digit code can set the server flag. The code expires after 10 minutes or five failed attempts. The server enforces the resend cooldown and reports `retryAfterSeconds`. A failed delivery leaves the account and session intact.

## Components

- `AuthLayout`: shared story panel, page heading, preferences and footer.
- `AuthStory` / `Brand` / `AuthIcon`: feature visuals.
- `LoginForm`: sign-in form; `useLoginForm` validates and submits, `GuestRoute` handles redirect.
- `AccountForm`: registration/recovery fields; `useAccountForm` owns validation and navigation.
- `AuthField`: label, input, validation error, password visibility.
- `pages/`: route composition only.

`AuthNotice` was replaced by dedicated registration and password-recovery routes.

## Translations

All UI copy, validation messages, placeholders, document titles, and accessible labels live in:

```text
src/i18n/locales/vi/{common,auth,landing}.json
src/i18n/locales/en/{common,auth,landing}.json
```

Use `useTranslation('auth')` and `t('login.title')`; do not put Vietnamese/English conditionals or prose in components. Store validation translation keys in state so existing errors translate immediately when the language changes. TypeScript checks translation keys through `src/i18n/i18next.d.ts`.

Default language is VI. The VI/EN selector is shared on landing and auth pages. The selected language persists under `orange-language`; `html.lang` and page titles update with it. If storage is unavailable, switching still works in the current app session.

## Themes

```text
src/styles/themes/light.css
src/styles/themes/dark.css
src/app/theme/ThemeProvider.tsx
src/components/preferences/AppearanceControls.tsx
```

Both theme files define the same semantic CSS tokens. Layout styles consume tokens, including SVG illustration colors. Add a new token to both themes. Avoid adding color literals to component styles.

Without a saved preference, theme follows the system. An explicit selection persists under `orange-theme`. The bootstrap in `index.html` applies theme before React loads to avoid a light flash in dark mode. Only display preferences are stored; form credentials are never stored.

## Checks

```bash
npm run check:locales
npm run lint
npm run build
```

Review both languages and themes at desktop/mobile widths; check form errors, password visibility, navigation, refresh, Back/Forward, and preference persistence against a local backend.
