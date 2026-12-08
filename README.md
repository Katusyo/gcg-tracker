# GCG Tracker

A browser-based Gundam Card Game deck builder. Search cards through the TCG API,
choose a color for each entry, edit quantities, and track your 50-card total
and estimated USD value.

## Run locally

```sh
npm install
npm start
```

`npm start` runs the static app locally at `http://127.0.0.1:8080`. To create
the production bundle, run `npm run build`; the files are written to `dist/`.

## Deploy the private API proxy

GitHub Pages is static hosting, so the API key must be stored as a Cloudflare
Worker secret rather than in the browser or the site bundle.

1. Install Wrangler and sign in to your Cloudflare account:

   ```sh
   npm install
   npx wrangler login
   ```

2. Deploy the proxy and set the API key as a secret. Wrangler prompts for the
   key without adding it to the repository:

   ```sh
   npm run deploy:api
   npm run set:api-key
   ```

3. Copy the Worker URL printed during deployment, such as
   `https://gcg-tracker-api.<your-account>.workers.dev`, into the page's
   **Search settings**. The URL is saved in the current browser. The key stays
   in Cloudflare and is never sent to the browser.

The Worker only accepts requests from this GitHub Pages site and local
development hosts, and proxies Gundam Card Game name searches to the TCG API.
