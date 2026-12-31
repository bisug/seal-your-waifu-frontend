// @ts-nocheck
const numberFormatter = new Intl.NumberFormat();

export function formatNumber(value) {
  const num = typeof value === "string" ? Number.parseFloat(value) : value;
  return numberFormatter.format(num || 0);
}

export function getStockRemaining(character = {}) {
  if (typeof character.stock_remaining === "number")
    return Math.max(0, character.stock_remaining);
  if (
    typeof character.stock_limit === "number" &&
    typeof character.sold_count === "number"
  ) {
    return Math.max(0, character.stock_limit - character.sold_count);
  }
  return null;
}

export function isSoldOut(character = {}) {
  const remaining = getStockRemaining(character);
  return Boolean(character.sold_out) || (remaining !== null && remaining <= 0);
}

export function getCharacterImageUrl(character = {}) {
  const candidate =
    character.img_url ||
    character.image_url ||
    character.image ||
    character.url ||
    character.img ||
    "";
  return candidate ? String(candidate).replace(/^http:\/\//i, "https://") : "";
}

export function cdnUrl(url) {
  return url
    ? String(url).replace(
        "https://raw.githubusercontent.com/PokeAPI/sprites/master/",
        "https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/",
      )
    : "";
}

export function getPokemonSpriteFallback(dex, shiny = false) {
  const num = Number(dex);
  if (!num || Number.isNaN(num)) return "";
  const base = shiny ? "shiny/" : "";
  return `https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/${base}${num}.png`;
}

const PLACEHOLDER_SVG =
  "<svg xmlns='http://www.w3.org/2000/svg' width='300' height='420' viewBox='0 0 300 420'>" +
  "<rect width='300' height='420' fill='#090b14'/>" +
  "<rect x='8' y='8' width='284' height='404' rx='10' fill='none' stroke='#1f2230' stroke-width='2'/>" +
  "<text x='150' y='200' font-family='Arial,Helvetica,sans-serif' font-size='26' font-weight='800' fill='#2a2d3a' text-anchor='middle' letter-spacing='3'>SEAL</text>" +
  "<text x='150' y='226' font-family='Arial,Helvetica,sans-serif' font-size='11' font-weight='600' fill='#3a3d4a' text-anchor='middle' letter-spacing='2'>NO IMAGE</text>" +
  "</svg>";

export const FALLBACK_IMAGE = `data:image/svg+xml;utf8,${encodeURIComponent(PLACEHOLDER_SVG)}`;
