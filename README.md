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

On the local app, enter your TCG API key in **API settings**. It is saved in
that browser's local storage and sent to the local proxy, which adds it to the
TCG API request. It is not embedded in the app bundle. Deck data is also saved
in the current browser's local storage.

GitHub Pages is static hosting and cannot run the API proxy. The published
page therefore disables card search; use `npm start` locally until you deploy
a separate backend proxy.
