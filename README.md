# GCG Tracker

A browser-based Gundam Card Game deck builder. Search cards through the TCG API,
choose a color for each entry, edit quantities, and track your 50-card total
and estimated USD value.

## Run locally

```sh
npm install
npm start
```

`npm start` builds the app and runs it at `http://127.0.0.1:3000`. To create
only the production bundle, run `npm run build`; the files are written to
`dist/`.

Set `TCG_API_KEY` in the ignored `.env` file. The local server forwards card
searches to the TCG API with the `X-API-Key` header, so the key is not included
in the browser bundle. Deck data is saved in the current browser's local
storage.
