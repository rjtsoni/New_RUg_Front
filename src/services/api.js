const productionApiBase = 'https://basic-darkgray-woodcock-69.hostingersite.com';
const normalizeApiBase = value => value.replace(/\/+$/, '');
const storefrontBase = normalizeApiBase(import.meta.env.VITE_API_URL || (import.meta.env.DEV ? '' : productionApiBase));
const customerBase = normalizeApiBase(import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:4000' : productionApiBase));
const storefrontCache = new Map();
const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const recordList = value => Array.isArray(value) ? value.filter(isRecord) : [];

async function getCachedJson(key, url, ttl = 12000, signal) {
  if (signal?.aborted) throw new DOMException('The request was aborted.', 'AbortError');
  const cached = storefrontCache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.data;
  const response = await fetch(url, { cache: 'default', signal });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.error || 'Could not load data from the storefront API.');
  if (!isRecord(data)) throw new Error('The storefront API returned an invalid response. Please try again.');
  if (!signal?.aborted) storefrontCache.set(key, { data, expiresAt: Date.now() + ttl });
  return data;
}

function resolveStorefrontMedia(value) {
  if (typeof value === 'string') {
    const brandedValue = value.replace(/\bAara Rugs\b/gi, 'Tanu Rugs');
    return brandedValue.startsWith('/api/storefront/media/') ? `${storefrontBase}${brandedValue}` : brandedValue;
  }
  if (Array.isArray(value)) return value.map(resolveStorefrontMedia);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, resolveStorefrontMedia(item)]));
  }
  return value;
}

export async function getStorefront() {
  const data = await getCachedJson('storefront', `${storefrontBase}/api/storefront`, 15000, AbortSignal.timeout(12000));
  return resolveStorefrontMedia({
    ...data,
    settings: isRecord(data.settings) ? data.settings : {},
    categories: recordList(data.categories),
    products: recordList(data.products),
    pages: recordList(data.pages),
    offers: recordList(data.offers)
  });
}

export async function getStorefrontProducts({ page = 1, limit = 9, keyword = '', category = 'All rugs', signal } = {}) {
  const params = new URLSearchParams({ page: String(page), limit: String(limit), keyword, category });
  const url = `${storefrontBase}/api/storefront/products?${params}`;
  const data = await getCachedJson(`products:${params}`, url, 12000, signal);
  return { ...data, products: recordList(data.products), total: Number(data.total) || 0, pages: Math.max(1, Number(data.pages) || 1) };
}

export async function getStorefrontProduct(productIdOrSlug, { signal } = {}) {
  const routeValue = String(productIdOrSlug || '');
  const objectIdPrefix = routeValue.match(/^([a-f\d]{24})-/i)?.[1];
  const lookup = objectIdPrefix || routeValue.replace(/^\d+-/, '');
  const url = `${storefrontBase}/api/storefront/product/${encodeURIComponent(lookup)}`;
  const data = await getCachedJson(`product:${lookup}`, url, 15000, signal);
  if (!isRecord(data.product)) throw new Error('Product details are unavailable. Please try again.');
  return { ...data, product: resolveStorefrontMedia(data.product) };
}

export async function warmStorefrontApi() {
  try {
    const response = await fetch(`${customerBase}/api/health`, { cache: 'no-store' });
    return response.ok;
  } catch {
    return false;
  }
}

export async function subscribeNewsletter(email) {
  const response = await fetch(`${storefrontBase}/api/storefront/newsletter`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Could not subscribe right now. Please try again.');
  return data;
}

export async function submitContactMessage(message) {
  const response = await fetch(`${storefrontBase}/api/storefront/contact`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(message)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Could not send your message. Please try again.');
  return data;
}

export async function getProductReviews(productId, { page = 1, limit = 10 } = {}) {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  const response = await fetch(`${storefrontBase}/api/storefront/products/${encodeURIComponent(productId)}/reviews?${params}`, { cache: 'no-store' });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Could not load product reviews.');
  return { ...data, reviews: recordList(data.reviews), pages: Math.max(1, Number(data.pages) || 1) };
}

export async function submitProductReview(productId, review) {
  const response = await fetch(`${storefrontBase}/api/storefront/products/${encodeURIComponent(productId)}/reviews`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(review)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Could not submit your review.');
  return data;
}

export function customerApi(path, options = {}) {
  return fetch(`${customerBase}${path}`, {
    ...options,
    credentials: 'include',
    headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...(options.headers || {}) }
  });
}
