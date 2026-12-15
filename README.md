# A Little Sorry

A mobile apology site with a teddy animation, three yes-or-no questions, and an optional note. Visitors can answer without signing in. Opening `public/index.html` locally gives a preview.

## GitHub Pages

The GitHub Actions workflow publishes only `public/`. In **Settings → Pages**, choose **GitHub Actions** as the publishing source. The published link appears under **Deployments** or **Settings → Pages**. [GitHub Pages publishing guide](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## Reply delivery and JSON storage

Deploy the Cloudflare Worker and its D1 database from the `backend` directory. Wrangler requires a Cloudflare account. [Cloudflare D1 setup](https://developers.cloudflare.com/d1/get-started/)

1. Sign in with `npx wrangler login`, then run `npx wrangler d1 create a-little-sorry-replies`.
2. Copy the database ID into `backend/wrangler.toml`. Set `SITE_ORIGIN` to the GitHub Pages origin, without a repository path or trailing slash.
3. From `backend`, run `npx wrangler d1 execute a-little-sorry-replies --remote --file=schema.sql`, then `npx wrangler deploy`.
4. In the GitHub repository, go to **Settings → Secrets and variables → Actions → Variables**. Set `REPLY_ENDPOINT` to the deployed Worker URL ending in `/replies`. Run **Publish apology site** again in **Actions**. Once deployed, send a test reply from the Pages link and verify the saved row before sharing it.

Each successful send stores one private JSON record with the server's UTC timestamp, the exact question text and answer for all three questions, and the optional note. Open the `replies` table in Cloudflare D1 to see the `response_json` records. To export the complete collection to a JSON file from PowerShell, run this in `backend`:

```powershell
$result = npx wrangler d1 execute a-little-sorry-replies --remote --json --command "SELECT response_json FROM replies ORDER BY timestamp, id" | ConvertFrom-Json
$replies = @($result[0].results | ForEach-Object { $_.response_json | ConvertFrom-Json })
ConvertTo-Json -InputObject $replies -Depth 8 | Set-Content -Encoding utf8 replies.json
```

Keep exports out of the public repository. The Worker has a write-only reply route. It acknowledges delivery only after the database write and uses the reply ID to avoid duplicating a retry.

For GitLab Pages, set the same URL directly in `public/index.html` on the form's `data-endpoint` attribute and use the GitLab Pages origin in the Worker configuration.
