# Orange UI

React + Vite + TypeScript frontend with VI/EN translations, light/dark themes, REST and Socket.IO.

[Tổng hợp chức năng và kịch bản báo cáo](docs/BAO_CAO_DEMO.md)

```bash
npm ci
npm run dev
```

Open `/home` for public reading or `/login` for a member session. The public feed, `/posts/:postId` and `/profile/:userId` use the guest API while the session is restored. Auth forms use the backend. `/preview` is a separate UI example.

See [Auth UI guide](src/features/auth/README.md) for routes, component ownership, translations, themes, and review steps.

```bash
npm run check:locales
npm run lint
node --test test/*.test.mjs
npm run build
```

## Cloudflare Workers

Production builds use `VITE_API_BASE_URL` from `.env.production` for REST and
Socket.IO. The Cloudflare Worker at `https://orange-api.pandad.id.vn` forwards
both to Railway V2. A build environment variable overrides this value, so remove
any old override before deploying. Development defaults to `http://localhost:3000`.
Use `npm run build` as the build command. `wrangler.jsonc` serves `dist/` and
falls back to `index.html` for direct links and reloads on React Router pages.

After building, check both deployment commands locally without uploading:

```bash
npx wrangler versions upload --dry-run
npx wrangler deploy --dry-run
```
