# Hosting — lifetime-free options

Mr.Robot is a local-first static PWA (no server needed for chat, keys or
history) with one optional cloud piece: the `/api/learn` + `/api/health`
endpoints. Without them the app simply stays in local-only mode — by design.

## Where it runs today

| URL | Host | Status |
|---|---|---|
| <https://iamtanzir.github.io/tanzir-ai/> | GitHub Pages (repo root) | Live — primary web/PWA deployment |
| <https://ai.tanzir-ahmed.workers.dev/> | Cloudflare Worker `ai` (dashboard-managed git build) | Live |
| Vercel | `vercel.json` is repo-ready (output `dist/`, `/api/*` functions) | Deploy with one import if wanted |

GitHub Pages and the workers.dev URL both answer 200 today.

## Lifetime-free, ranked for this app

### 1. Cloudflare Pages — closest to truly unlimited

- Unlimited bandwidth and requests for static assets, free SSL, free custom
  domains on Cloudflare DNS, 500 build minutes/month on the free plan.
- Frontend: import the repo, build command `npm run build`, output
  directory `dist`. The `dist/` folder is a complete self-contained site.
- Backend later: Pages Functions / Workers free tier allows 100k requests
  per day (resets daily) — effectively unlimited for personal use, but the
  current `api/` handlers are Vercel/Node-style `(req, res)` and would need
  a small port to the fetch-handler style first.

### 2. GitHub Pages — already live, zero setup

- Free for public repos, custom domain supported. Soft limits: ~1 GB site,
  ~100 GB/month bandwidth (the app is well under both). This is what the
  in-app updater already uses (`version.json` + `downloads/MrRobot.apk`).

### 3. Vercel Hobby — free, but capped

- Config already in the repo (`vercel.json`). Hobby plan: ~100 GB/month
  bandwidth, serverless-function execution limits, personal use only.
  Fine for the optional `/api/learn` backend; not the unlimited choice.

### Not lifetime-free

Render / Railway / Fly.io free tiers have been removed, time-limited or
sleep-based — fine for trials, not for "publish once, runs forever".

## Deploy separation (how publishing works now)

One codebase, three independent deploy channels — pushing code never
auto-builds mobile/PC binaries, and a release never redeploys the website:

| Channel | Trigger | What ships |
|---|---|---|
| Web (GitHub Pages) | push to `main` | Static site straight from the repo root — direct repo deploy, no build step |
| Mobile + PC (all platforms) | Manual: `gh workflow run release-all.yml -f tag=<tag>` | APK/AAB, EXE/DMG/AppImage/DEB, IPA, Web zip, source — attached to that release only |
| Android test APK | tag push `v*` or manual dispatch | Debug APK build artifact only (never published) |
| Model catalog sync | monthly schedule + manual | `models-free.json` update commit |

External git auto-deploys are **not** part of this flow. To keep branch
checks green, disconnect them once in their dashboards (the deployments
themselves stay live):

- **Vercel:** project → Settings → Git → Disconnect repository.
  `vercel.json` remains in the repo only for occasional manual
  `vercel --prod` CLI deploys.
- **Cloudflare Workers Builds:** dashboard → Workers & Pages → `ai` →
  Builds → disconnect the git build (or pause automatic builds). The
  existing `ai.tanzir-ahmed.workers.dev` deployment keeps serving its
  last build either way.

## Verdict

- **Frontend (the whole app experience): Cloudflare Pages** for unlimited
  bandwidth, or stay on **GitHub Pages** which is already live and free.
- **Backend (`/api/learn`):** keep it off (local-only mode) or on a
  daily-reset free quota (Workers 100k/day). Nothing serverless is
  literally unlimited forever — daily-reset quotas are as close as it gets
  for a personal project.
- The recurring red "Workers Builds: ai" check on `main` is the external
  Cloudflare git-build status only; it does not affect Pages, the releases,
  or either live URL above.
