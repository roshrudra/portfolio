# Content editor (Sveltia CMS) setup

The portfolio ships with a Git-backed editor at `/admin/`, powered by [Sveltia CMS](https://sveltiacms.app/). Editors work in a browser; saving commits JSON changes to the repository, and the host rebuilds the static site.

The content schema lives in [`admin/config.yml`](../admin/config.yml). The public shell lives in [`admin/index.html`](../admin/index.html).

> **Current state:** the repository is live at [`roshrudra/portfolio`](https://github.com/roshrudra/portfolio), the site is live at `https://rudraroshan.pages.dev/`, and the authenticator Worker is deployed at `https://sveltia-cms-auth.rudraroshan.workers.dev` (set as `base_url` in `admin/config.yml`). The Worker has `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` and `ALLOWED_DOMAINS=rudraroshan.pages.dev` configured for the GitHub App. The GitHub sign-in flow starts correctly from `https://rudraroshan.pages.dev/admin/`; the steps below document how the setup was built and how to recreate it. Locally, the preview's **Work with Local Repository** option works without any GitHub setup.

## How authentication works

```text
Browser → Sveltia CMS → Sveltia CMS Authenticator (Cloudflare Worker)
        → GitHub App → roshrudra/portfolio
```

The authenticator handles the OAuth code exchange so the client secret never reaches the browser. It does not store content; it returns a short-lived token to the signed-in browser. Only GitHub accounts with write access to the repository can publish. Sveltia itself loads from a pinned CDN URL (`@sveltia/cms@5.6.2`), so `/admin/` needs network access while public pages do not.

## Option A — access token (quick start)

Use this to try the editor on a deployed site before setting up a GitHub App.

1. Make sure the site is deployed on Cloudflare Pages at `https://rudraroshan.pages.dev/` (project name `rudraroshan`, connected to `roshrudra/portfolio`). The shorter `rudra.pages.dev` was already claimed by another Cloudflare account.
2. Open the deployed `/admin/` page.
3. Select **Sign In Using Access Token**.
4. Create a **fine-grained personal access token** limited to your portfolio repository with:
   - **Repository access:** only the portfolio repository;
   - **Contents:** Read and write.
5. Paste the token into the CMS.

The token is stored only in that browser. Revoke it from GitHub settings when it is no longer needed, or switch to the GitHub App flow below for day-to-day use.

## Option B — GitHub App + authenticator (recommended)

### 1. Deploy the authenticator Worker

Use the official [Sveltia CMS Authenticator](https://github.com/sveltia/sveltia-cms-auth).

**Dashboard route**

1. Open the [Deploy to Cloudflare Workers](https://deploy.workers.cloudflare.com/?url=https://github.com/sveltia/sveltia-cms-auth) link.
2. Sign in to Cloudflare if prompted.
3. Keep the worker name `sveltia-cms-auth` (the name in the authenticator's `wrangler.toml`).
4. The URL is then `https://sveltia-cms-auth.<your-workers-subdomain>.workers.dev`. For this account the subdomain is `rudraroshan`, so the Worker is already deployed at:

   ```text
   https://sveltia-cms-auth.rudraroshan.workers.dev
   ```

**Wrangler route**

```bash
git clone https://github.com/sveltia/sveltia-cms-auth.git
cd sveltia-cms-auth
npx wrangler login
npx wrangler deploy
```

The worker URL is printed after deployment. `admin/config.yml` already lists `https://sveltia-cms-auth.rudraroshan.workers.dev` as `base_url`.

### 2. Register a GitHub App

Open GitHub → **Settings** → **Developer settings** → **GitHub Apps** → **New GitHub App**. The prefilled link below sets the name, homepage, webhook and contents permission for you (adjust the name if it is already taken):

```text
https://github.com/settings/apps/new?name=Rudra+Roshan+Portfolio+CMS&url=https%3A%2F%2Frudraroshan.pages.dev&webhook_active=false&contents=write&pull_requests=write
```

Then confirm:

| Field | Value |
| --- | --- |
| GitHub App name | `Rudra Roshan Portfolio CMS` (or another unique name) |
| Homepage URL | `https://rudraroshan.pages.dev` |
| Identifying and authorizing users → Callback URL | `https://sveltia-cms-auth.rudraroshan.workers.dev/callback` |
| Expire user authorization tokens | Checked |
| Request user authorization (OAuth) during installation | Unchecked |
| Webhook → Active | Unchecked |
| Where can this app be installed | Only on this account |

Repository permissions:

| Permission | Access |
| --- | --- |
| Contents | Read and write |
| Metadata | Read-only (selected automatically) |
| Workflows | No access (only needed if editing `.github/workflows`) |

Create the app, then:

1. Copy the **Client ID**.
2. Select **Client secrets** → **Generate a new client secret** and copy it. It is shown only once.
3. Select **Install App**, install it on your account, and choose **Only select repositories** → your portfolio repository (for example `roshrudra/portfolio`).
4. Confirm the installation has read/write access to repository contents.

### 3. Configure the Worker

In Cloudflare, open the `sveltia-cms-auth` worker → **Settings** → **Runtime variables and secrets**, and add (or run `npx wrangler secret put GITHUB_CLIENT_SECRET` and add the two plain-text variables):

| Variable | Value | Secret? |
| --- | --- | --- |
| `GITHUB_CLIENT_ID` | Client ID from the GitHub App | No |
| `GITHUB_CLIENT_SECRET` | Client secret from the GitHub App | Yes |
| `ALLOWED_DOMAINS` | `rudraroshan.pages.dev` (or your final domain) | No |

`ALLOWED_DOMAINS` is optional in the Worker, but set it: it stops other sites from using your authenticator and only releases tokens to pages served from your domain. Multiple domains are comma-separated; if you add a custom domain later, add it here too. Do not include a protocol or path.

Save and deploy the worker when Cloudflare asks.

### 4. Point the CMS at the Worker

Edit `admin/config.yml`:

```yaml
backend:
  name: github
  repo: roshrudra/portfolio
  branch: main
  base_url: https://sveltia-cms-auth.rudraroshan.workers.dev
```

This is already set in `admin/config.yml`. Use the Worker URL exactly, with no trailing slash. `site_url` and `display_url` are already set to `https://rudraroshan.pages.dev`.

### 5. Sign in and verify

1. Open `https://rudraroshan.pages.dev/admin/` (or your domain).
2. Select **Sign In with GitHub**.
3. Authorise the GitHub App on first use.
4. You should see the **Portfolio** collection with seven entries (Home, About, Expertise, Scholarship, Career, Contact, Site settings) and **CV Templates** with two entries.
5. Make a small edit and select **Save**.
6. Confirm Sveltia reports a successful commit.
7. Open your host's deployment list and confirm the commit built successfully.
8. Refresh the live site and check the change.

## Using the CMS

| Collection | Maps to | Notes |
| --- | --- | --- |
| Portfolio → Home | `content/home.json` | Hero copy, role, portrait captions, stats, marquee. |
| Portfolio → About | `content/about.json` | Story paragraphs, profile facts, quote, method steps. |
| Portfolio → Expertise | `content/capabilities.json` | Four capability cards and certification. |
| Portfolio → Scholarship | `content/work.json` | Publications, fixed filter labels/count nouns, dossier dialogs. |
| Portfolio → Career | `content/experience.json` | Roles, signals, education and record appendix. |
| Portfolio → Contact | `content/contact.json` | Contact band, emoji-marked meta links, form copy, footer. |
| Portfolio → Site settings | `content/site.json` | Name, canonical URL, public contact details, SEO/OG defaults. |
| CV Templates | `content/resumes/*.json` | Fields printed in the downloadable PDF CV. |

Good to know:

- **Active CV template:** switch on **Active template** for exactly one template. The next build turns it into `/resume.pdf`; the others remain as alternates.
- **Images:** upload to the media library (stored in `media/` and served from `/media/`). Use local images only — the build rejects remote URLs. The portrait is square-cropped in CSS; the build reads actual dimensions. After changing the portrait, refresh the social card with `node scripts/make-og.mjs` (macOS) or replace `media/og-image.jpg` yourself at 1200 × 630.
- **Resume with image:** the second career-sidebar download, `media/resume-with-image.pdf`, is served as-is and is never regenerated by the build. Upload a replacement PDF to the media library with that same filename. Its button label is the Career → Credentials → *Resume with image download button* field.
- **Contact details:** each row in Contact → Contact details shows a circular tile before the label — an optional *Emoji* (📍 Based in, 🎓 Available for, 📞 Telephone, ✉️ Write to, 💻 GitHub, 🆔 ORCID, 🌐 Portfolio) or an optional *Icon image* path (for example `/assets/icons/linkedin.png` for LinkedIn), which overrides the emoji. Leave both blank to omit the tile. The link label carries the full visible URL while the URL field holds the `https://`, `mailto:` or `tel:` target.
- **CV profile bar:** whichever of `githubUrl`, `linkedinUrl`, `orcidUrl` and `portfolioUrl` are set under CV Template → Header appear as the icon bar below *Academic Profile*, with the URL printed under each label when **Print link URLs** is on. The active template sets LinkedIn, ORCID and the portfolio URL and prints the URLs.
- **CV extra sections:** *Publications*, *Adjudications* and similar sections are appended at the end of the chosen column. Left-column extra sections show an emoji icon (set it per section, for example 🧭 for *Skills & interests*; blank falls back to 📌). Right-column headings never show an icon and start flush with the column.
- **Filters:** the filter IDs stay fixed (`all`, `books`, `papers`, `commentary`); edit the labels, which categories each publication belongs to, and the count nouns (`work`/`works`).
- **Work titles:** a publication's title also generates its slug and dialog ID. Avoid changing titles unnecessarily; duplicates fail the build.
- **Inline formatting:** fields marked with the hint support `**bold**` and `*italic*`. HTML is escaped first, so raw HTML is never rendered.
- **After any CMS save:** the host rebuilds automatically. Locally, run `npm run build` to see the change.

## Local CMS testing

Open `http://localhost:8125/admin/` while `npm run preview` is running.

- **Work with Local Repository:** on localhost, Sveltia shows this option. In Chromium-based browsers (Chrome, Edge, Brave, Arc) you can grant access to the project root folder and edit the JSON files directly. Run `npm run build` afterwards. This needs no GitHub setup.
- **GitHub sign-in from localhost:** if `ALLOWED_DOMAINS` contains only `rudraroshan.pages.dev`, GitHub sign-in from `localhost` is rejected. To test OAuth locally, temporarily add `localhost` to `ALLOWED_DOMAINS` (and redeploy the Worker), and make sure the GitHub App callback points at your Worker.
- **If GitHub sign-in fails:** confirm the Worker has `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` and `ALLOWED_DOMAINS=rudraroshan.pages.dev`, and that the GitHub App is installed on `roshrudra/portfolio`. Use local repository mode in the meantime.

## Troubleshooting

| Symptom | Likely cause |
| --- | --- |
| Admin shows *Opening the content editor…* forever | The Sveltia CDN script could not load (offline, blocked CDN or content blocker). Check the browser console/network tab. |
| Sign-in reports a configuration or network error | `base_url` does not match the deployed Worker URL, has a typo, or has a trailing slash. It should be exactly `https://sveltia-cms-auth.rudraroshan.workers.dev`. |
| `redirect_uri_mismatch` | The GitHub App callback URL is not exactly `<worker-url>/callback`. |
| Worker returns `Not Found` | `base_url` points at the wrong Worker, or includes a trailing slash. |
| Worker refuses the request | The site's hostname is missing from `ALLOWED_DOMAINS`, or `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` are missing/wrong in the Worker settings. |
| `Resource not accessible by integration` | The GitHub App is not installed on the repository, or lacks **Contents: Read and write**. |
| Sign-in works but the repository is not found | `backend.repo` is wrong or the repository is empty. |
| Save fails or the CMS shows validation errors | `admin/config.yml` and the JSON file shape disagree. Check the browser console; JSON keys are case-sensitive. |
| Save succeeds but the site does not change | The host is not running `npm run build` with output directory `dist`, or the build failed — check the deployment log. A failed build usually means duplicate work titles, an invalid filter ID or a missing image. |
| Images do not update | The upload must be committed to `media/` and the deployment must succeed. Check that the path in JSON starts with `/media/`. |
| GitHub sign-in works locally but not live (or vice versa) | `ALLOWED_DOMAINS` does not include that hostname. |

## Security notes

- `/admin/` is public, but it cannot write anything without a GitHub token that has access to the repository.
- `noindex` meta tags, `robots.txt` (`Disallow: /admin/`) and `_headers` (`X-Robots-Tag: noindex` and `Cache-Control: no-store` on `/admin/*`) reduce indexing and stale caching, but they are not access control.
- The GitHub App client secret belongs only in the Worker's secret settings. Never commit it to this repository or paste it into the CMS config.
- Fine-grained access tokens used with **Sign In Using Access Token** live in that browser's storage. Revoke them in GitHub settings when no longer needed.
- If the editor is no longer needed, remove or revoke the GitHub App installation and delete the Worker.
