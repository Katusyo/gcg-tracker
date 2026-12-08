import "./styles.css";

const DECK_STORAGE = "gcg-tracker-deck";
const API_PROXY_STORAGE = "gcg-tracker-api-proxy-url";
const LEGACY_API_KEY_STORAGE = "gcg-tracker-api-key";
const colors = ["red", "purple", "blue", "white", "green"];

const elements = {
  apiProxyUrl: document.querySelector("#api-proxy-url"),
  cardCount: document.querySelector("#card-count"),
  clearApiProxy: document.querySelector("#clear-api-proxy"),
  colorFilter: document.querySelector("#color-filter"),
  countMessage: document.querySelector("#count-message"),
  deckList: document.querySelector("#deck-list"),
  deckStatus: document.querySelector("#deck-status"),
  deckValue: document.querySelector("#deck-value"),
  deckWarning: document.querySelector("#deck-warning"),
  emptyDeck: document.querySelector("#empty-deck"),
  searchButton: document.querySelector("#search-button"),
  searchForm: document.querySelector("#search-form"),
  searchQuery: document.querySelector("#search-query"),
  searchResults: document.querySelector("#search-results"),
  searchStatus: document.querySelector("#search-status"),
  searchUnavailable: document.querySelector("#search-unavailable"),
  settings: document.querySelector(".settings"),
  settingsForm: document.querySelector("#settings-form"),
  settingsStatus: document.querySelector("#settings-status"),
  visibleCount: document.querySelector("#visible-count"),
};

function getStoredValue(key) {
  try {
    return { value: localStorage.getItem(key), error: null };
  } catch (error) {
    return { value: null, error };
  }
}

function readDeck() {
  const stored = getStoredValue(DECK_STORAGE);
  if (stored.error) {
    return { deck: [], error: "Could not read the saved deck from local storage." };
  }
  if (!stored.value) return { deck: [], error: null };

  try {
    const parsed = JSON.parse(stored.value);
    if (!Array.isArray(parsed)) throw new Error("Deck data is not a list.");

    const valid = parsed.every(
      (entry) =>
        entry &&
        typeof entry.entryId === "string" &&
        entry.card &&
        typeof entry.card.id === "string" &&
        typeof entry.card.name === "string" &&
        colors.includes(entry.color) &&
        Number.isInteger(entry.quantity) &&
        entry.quantity > 0 &&
        Number.isFinite(entry.card.price) &&
        entry.card.price >= 0,
    );
    if (!valid) throw new Error("Deck data has an invalid card entry.");
    return { deck: parsed, error: null };
  } catch (error) {
    return { deck: [], error: "Saved deck data is invalid and could not be loaded." };
  }
}

const storedDeck = readDeck();
const storedApiProxy = getStoredValue(API_PROXY_STORAGE);
let deck = storedDeck.deck;
let activeSearch;

if (storedApiProxy.value) {
  elements.apiProxyUrl.value = storedApiProxy.value;
  elements.settingsStatus.textContent = "Saved Worker URL loaded from this browser.";
}
if (storedApiProxy.error) {
  elements.settingsStatus.textContent = "Could not read the Worker URL saved in this browser.";
  elements.settingsStatus.classList.add("error");
}
try {
  localStorage.removeItem(LEGACY_API_KEY_STORAGE);
} catch (error) {
  elements.settingsStatus.textContent = "Could not remove the API key saved by the previous version.";
  elements.settingsStatus.classList.add("error");
}

function formatCurrency(value) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(value);
}

function setStatus(element, message, type = "") {
  element.textContent = message;
  element.classList.toggle("error", type === "error");
  element.classList.toggle("success", type === "success");
}

function saveDeck() {
  try {
    localStorage.setItem(DECK_STORAGE, JSON.stringify(deck));
    setStatus(elements.deckStatus, "Deck saved in this browser.", "success");
    return true;
  } catch (error) {
    setStatus(elements.deckStatus, "Could not save your deck to local storage.", "error");
    return false;
  }
}

function saveApiProxyUrl(value) {
  try {
    localStorage.setItem(API_PROXY_STORAGE, value);
    setStatus(elements.settingsStatus, "Worker URL saved in this browser.", "success");
    elements.searchUnavailable.hidden = true;
    setStatus(elements.searchStatus, "Worker connected. Search for a card by name.");
  } catch (error) {
    setStatus(elements.settingsStatus, "Could not save the Worker URL in this browser.", "error");
  }
}

function validProxyUrl(value) {
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      ["/", "/search"].includes(url.pathname) &&
      !url.search &&
      !url.hash
    );
  } catch (error) {
    return false;
  }
}

function safeImageUrl(value) {
  if (typeof value !== "string" || !value.trim()) return "";
  try {
    const url = new URL(value, window.location.href);
    return ["http:", "https:"].includes(url.protocol) ? url.href : "";
  } catch (error) {
    return "";
  }
}

function firstValue(...values) {
  return values.find((value) => value !== undefined && value !== null && value !== "");
}

function parsePrice(value) {
  if (typeof value === "number") return Number.isFinite(value) && value >= 0 ? value : null;
  if (typeof value === "string") {
    const amount = Number.parseFloat(value.replace(/[^0-9.-]/g, ""));
    return Number.isFinite(amount) && amount >= 0 ? amount : null;
  }
  if (value && typeof value === "object") {
    return parsePrice(firstValue(value.market, value.marketPrice, value.market_price, value.price));
  }
  return null;
}

function normalizeCard(raw, index) {
  if (!raw || typeof raw !== "object") return null;
  const name = firstValue(raw.name, raw.card_name, raw.cardName, raw.title);
  if (typeof name !== "string" || !name.trim()) return null;

  const setValue = firstValue(raw.set, raw.set_name, raw.setName, raw.expansion);
  const rarityValue = firstValue(raw.rarity, raw.card_rarity, raw.cardRarity);
  const imageValue = firstValue(
    raw.image,
    raw.image_url,
    raw.imageUrl,
    raw.imageUrlSmall,
    raw.image_url_small,
    raw.images?.large,
    raw.images?.small,
  );
  const parsedPrice = parsePrice(firstValue(
    raw.market_price,
    raw.marketPrice,
    raw.market_value,
    raw.marketValue,
    raw.prices?.market,
    raw.prices?.marketPrice,
    raw.prices?.tcgplayer?.market,
    raw.price,
  ));
  const id = firstValue(raw.id, raw.card_id, raw.cardId, raw.uuid);

  return {
    id: String(id ?? `${name.trim()}-${setValue ?? index}`),
    name: name.trim(),
    set: typeof setValue === "string" ? setValue : "",
    rarity: typeof rarityValue === "string" ? rarityValue : "",
    image: safeImageUrl(typeof imageValue === "string" ? imageValue : ""),
    price: parsedPrice ?? 0,
    hasPrice: parsedPrice !== null,
  };
}

function extractCards(payload, depth = 0) {
  if (depth > 4 || payload == null) return null;
  if (Array.isArray(payload)) return payload;
  if (typeof payload !== "object") return null;

  for (const key of ["results", "cards", "data", "items"]) {
    if (Object.hasOwn(payload, key)) {
      const result = extractCards(payload[key], depth + 1);
      if (result !== null) return result;
    }
  }
  return null;
}

function makeElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function renderSearchResults(cards) {
  elements.searchResults.replaceChildren();
  cards.forEach((card) => {
    const item = makeElement("article", "result-card");
    const image = card.image
      ? document.createElement("img")
      : makeElement("div", "card-placeholder", "G");
    if (card.image) {
      image.className = "card-image";
      image.src = card.image;
      image.alt = `${card.name} card`;
      image.loading = "lazy";
      image.addEventListener("error", () => {
        image.replaceWith(makeElement("div", "card-placeholder", "G"));
      }, { once: true });
    }

    const details = makeElement("div", "result-details");
    details.append(
      makeElement("h3", "card-name", card.name),
      makeElement("p", "card-meta", [card.set, card.rarity].filter(Boolean).join(" · ") || "Card details unavailable"),
      makeElement("p", "card-price", card.hasPrice ? formatCurrency(card.price) : "Price unavailable"),
    );

    const actions = makeElement("div", "result-actions");
    const colorSelect = makeElement("select", "color-select");
    colorSelect.setAttribute("aria-label", `Color for ${card.name}`);
    for (const color of colors) {
      const option = makeElement("option", "", color[0].toUpperCase() + color.slice(1));
      option.value = color;
      colorSelect.append(option);
    }
    const addButton = makeElement("button", "button button-add", "Add");
    addButton.type = "button";
    addButton.addEventListener("click", () => addCard(card, colorSelect.value));
    actions.append(colorSelect, addButton);
    item.append(image, details, actions);
    elements.searchResults.append(item);
  });
}

function addCard(card, color) {
  const existing = deck.find((entry) => entry.card.id === card.id && entry.color === color);
  if (existing) {
    existing.quantity += 1;
  } else {
    deck.push({
      entryId: `${card.id}-${color}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      card,
      color,
      quantity: 1,
    });
  }
  renderDeck();
  saveDeck();
}

function renderDeck() {
  const totalCards = deck.reduce((total, entry) => total + entry.quantity, 0);
  const totalValue = deck.reduce((total, entry) => total + entry.card.price * entry.quantity, 0);
  elements.cardCount.replaceChildren(
    document.createTextNode(String(totalCards)),
    makeElement("small", "", " / 50"),
  );
  elements.deckValue.textContent = formatCurrency(totalValue);
  elements.countMessage.textContent =
    totalCards === 50
      ? "Deck is battle ready"
      : totalCards < 50
        ? `${50 - totalCards} more to 50`
        : `${totalCards - 50} over 50`;
  elements.deckWarning.classList.toggle("complete", totalCards === 50);
  elements.deckWarning.replaceChildren();
  if (totalCards === 50) {
    elements.deckWarning.append(makeElement("span", "warning-icon", "✓"), document.createTextNode("Deck complete — 50 cards."));
  } else {
    const message =
      totalCards < 50
        ? `Your deck has ${totalCards} ${totalCards === 1 ? "card" : "cards"}. Add ${50 - totalCards} more to reach 50.`
        : `Your deck has ${totalCards} cards, ${totalCards - 50} over the 50-card limit.`;
    elements.deckWarning.append(
      makeElement("span", "warning-icon", "!"),
      document.createTextNode(message),
    );
  }

  const filter = elements.colorFilter.value;
  const visibleDeck = deck.filter((entry) => filter === "all" || entry.color === filter);
  const visibleTotal = visibleDeck.reduce((count, entry) => count + entry.quantity, 0);
  elements.visibleCount.textContent = `${visibleTotal} ${visibleTotal === 1 ? "card" : "cards"}`;
  elements.emptyDeck.hidden = deck.length > 0;
  elements.deckList.replaceChildren();

  visibleDeck.forEach((entry) => {
    const row = makeElement("article", "deck-card");
    const image = entry.card.image
      ? document.createElement("img")
      : makeElement("div", "card-placeholder deck-placeholder", "G");
    if (entry.card.image) {
      image.className = "deck-card-image";
      image.src = entry.card.image;
      image.alt = `${entry.card.name} card`;
      image.loading = "lazy";
      image.addEventListener("error", () => {
        image.replaceWith(makeElement("div", "card-placeholder deck-placeholder", "G"));
      }, { once: true });
    }

    const details = makeElement("div", "deck-card-details");
    details.append(
      makeElement("h3", "card-name", entry.card.name),
      makeElement("p", "card-meta", [entry.card.set, entry.card.rarity].filter(Boolean).join(" · ") || "Card details unavailable"),
    );
    const controls = makeElement("div", "deck-card-controls");
    const colorSelect = makeElement("select", "deck-color-select");
    colorSelect.setAttribute("aria-label", `Color for ${entry.card.name}`);
    colorSelect.dataset.entryId = entry.entryId;
    for (const color of colors) {
      const option = makeElement("option", "", color[0].toUpperCase() + color.slice(1));
      option.value = color;
      option.selected = color === entry.color;
      colorSelect.append(option);
    }
    const quantity = document.createElement("input");
    quantity.type = "number";
    quantity.min = "1";
    quantity.step = "1";
    quantity.value = String(entry.quantity);
    quantity.className = "quantity-input";
    quantity.setAttribute("aria-label", `Quantity of ${entry.card.name}`);
    quantity.dataset.entryId = entry.entryId;
    const price = makeElement(
      "span",
      "deck-card-price",
      entry.card.hasPrice ? formatCurrency(entry.card.price * entry.quantity) : "Price unavailable",
    );
    const removeButton = makeElement("button", "remove-button", "Remove");
    removeButton.type = "button";
    removeButton.setAttribute("aria-label", `Remove ${entry.card.name} from deck`);
    removeButton.addEventListener("click", () => {
      deck = deck.filter((item) => item.entryId !== entry.entryId);
      renderDeck();
      saveDeck();
    });
    controls.append(colorSelect, quantity, price, removeButton);
    row.append(image, details, controls);
    elements.deckList.append(row);
  });
}

elements.searchForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const proxyUrl = elements.apiProxyUrl.value.trim();
  if (!validProxyUrl(proxyUrl)) {
    setStatus(elements.searchStatus, "Set a valid HTTPS Worker URL in Search settings first.", "error");
    elements.settings.open = true;
    elements.apiProxyUrl.focus();
    return;
  }

  const query = elements.searchQuery.value.trim();
  if (!query) {
    setStatus(elements.searchStatus, "Enter a card name to search.", "error");
    return;
  }
  activeSearch?.abort();
  activeSearch = new AbortController();
  const request = activeSearch;
  elements.searchButton.disabled = true;
  elements.searchButton.textContent = "Searching…";
  elements.searchResults.replaceChildren();
  setStatus(elements.searchStatus, "Searching the card database…");

  try {
    const url = new URL(proxyUrl);
    url.search = new URLSearchParams({ q: query }).toString();
    const response = await fetch(url, {
      signal: request.signal,
    });
    if (!response.ok) {
      const errorText = await response.text();
      let details = "";
      try {
        details = JSON.parse(errorText).error ?? "";
      } catch (error) {
        details = "";
      }
      throw new Error(`Card search failed (${response.status} ${response.statusText}).${details ? ` ${details}` : ""}`);
    }
    const payload = await response.json();
    const rawCards = extractCards(payload);
    if (rawCards === null) {
      throw new Error("The API response did not contain a card list.");
    }
    const cards = rawCards.map(normalizeCard).filter(Boolean);
    if (!cards.length) {
      setStatus(elements.searchStatus, "No cards found. Try a different name.");
      return;
    }
    renderSearchResults(cards);
    setStatus(elements.searchStatus, `${cards.length} ${cards.length === 1 ? "card" : "cards"} found.`);
  } catch (error) {
    if (error.name !== "AbortError") {
      setStatus(elements.searchStatus, error.message || "Could not search the card database.", "error");
    }
  } finally {
    if (activeSearch === request) {
      elements.searchButton.disabled = false;
      elements.searchButton.textContent = "Search cards";
      activeSearch = null;
    }
  }
});

elements.deckList.addEventListener("change", (event) => {
  const colorSelect = event.target.closest(".deck-color-select");
  if (colorSelect) {
    const entry = deck.find((item) => item.entryId === colorSelect.dataset.entryId);
    if (!entry) return;
    const matchingEntry = deck.find(
      (item) => item !== entry && item.card.id === entry.card.id && item.color === colorSelect.value,
    );
    if (matchingEntry) {
      matchingEntry.quantity += entry.quantity;
      deck = deck.filter((item) => item !== entry);
    } else {
      entry.color = colorSelect.value;
    }
    renderDeck();
    saveDeck();
    return;
  }

  const input = event.target.closest(".quantity-input");
  if (!input) return;
  const quantity = Number(input.value);
  const entry = deck.find((item) => item.entryId === input.dataset.entryId);
  if (!entry) return;
  if (!Number.isInteger(quantity) || quantity < 1) {
    input.value = String(entry.quantity);
    setStatus(elements.deckStatus, "Quantity must be a whole number greater than zero.", "error");
    return;
  }
  entry.quantity = quantity;
  renderDeck();
  saveDeck();
});

elements.settingsForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const proxyUrl = elements.apiProxyUrl.value.trim();
  if (!validProxyUrl(proxyUrl)) {
    setStatus(elements.settingsStatus, "Enter a valid HTTPS Worker URL.", "error");
    return;
  }
  saveApiProxyUrl(proxyUrl);
});

elements.clearApiProxy.addEventListener("click", () => {
  try {
    localStorage.removeItem(API_PROXY_STORAGE);
    elements.apiProxyUrl.value = "";
    setStatus(elements.settingsStatus, "Worker URL removed from this browser.");
    setStatus(elements.searchStatus, "Set a Worker URL in Search settings to search.");
    elements.searchUnavailable.hidden = false;
  } catch (error) {
    setStatus(elements.settingsStatus, "Could not remove the saved Worker URL.", "error");
  }
});

elements.colorFilter.addEventListener("change", renderDeck);
if (storedDeck.error) {
  setStatus(elements.deckStatus, storedDeck.error, "error");
}
if (!validProxyUrl(storedApiProxy.value ?? "")) {
  elements.searchUnavailable.hidden = false;
}
renderDeck();
