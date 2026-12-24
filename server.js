const brand = 'Tanu Rugs';
const baseDescription = 'Thoughtfully designed rugs for modern homes, with inviting textures and considered designs.';

const escapeHtml = value => String(value).replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[character]));

const plainDescription = value => String(value || '')
  .replace(/<[^>]*>/g, ' ')
  .replace(/&nbsp;/gi, ' ')
  .replace(/&amp;/gi, '&')
  .replace(/&lt;/gi, '<')
  .replace(/&gt;/gi, '>')
  .replace(/&quot;/gi, '"')
  .replace(/&#39;|&apos;/gi, "'")
  .replace(/\s+/g, ' ')
  .trim()
  .replace(/\bAara Rugs\b/gi, 'Tanu Rugs');

const slugifyRouteSegment = value => String(value || '')
  .normalize('NFKD')
  .replace(/[\u0300-\u036f]/g, '')
  .trim()
  .toLowerCase()
  .replace(/&/g, '-')
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-+|-+$/g, '');

function getCleanRoute(pathname) {
  const match = pathname.match(/^\/(collections|products|pages)\/([^/]+)(.*)$/i);
  if (!match) return pathname;
  let segment;
  try { segment = decodeURIComponent(match[2]); } catch { segment = match[2]; }
  const cleanSegment = match[1].toLowerCase() === 'products'
    ? (() => {
      const idPrefix = segment.match(/^([a-f\d]{24})-(.+)$/i);
      return idPrefix ? `${idPrefix[1].toLowerCase()}-${slugifyRouteSegment(idPrefix[2])}` : slugifyRouteSegment(segment);
    })()
    : slugifyRouteSegment(segment);
  return `/${match[1].toLowerCase()}/${cleanSegment}${match[3]}`;
}

function getPageMetadata(pathname, storefront = null) {
  const parts = pathname.split('/').filter(Boolean).map(part => decodeURIComponent(part));
  const actualBrand = String(storefront?.settings?.brand?.companyName || storefront?.settings?.brand?.logoText || brand)
    .replace(/\bAara Rugs\b/gi, 'Tanu Rugs');
  if (!parts.length) {
    const homepage = storefront?.settings?.homepage || {};
    return {
      title: `${homepage.heroTitle || actualBrand} — Rugs for the way you live`,
      description: plainDescription(homepage.seoDescription || homepage.heroDescription || baseDescription),
      keywords: [actualBrand, 'rugs', 'handcrafted rugs', ...(storefront?.categories || []).slice(0, 5).map(item => item.name)]
    };
  }

  if (parts[0] === 'collections' && parts[1]) {
    const categorySlug = parts[1].toLowerCase();
    const category = storefront?.categories?.find(item => item.slug?.toLowerCase() === categorySlug || item.name?.toLowerCase() === categorySlug)?.name || parts[1].replace(/[-_]+/g, ' ');
    return { title: `${category} Rugs | ${actualBrand}`, description: plainDescription(storefront?.categories?.find(item => item.name === category)?.description || `Explore ${category} rugs at ${actualBrand}. Discover considered designs, inviting textures and styles for every room.`), keywords: [category, `${category} rugs`, actualBrand, 'handcrafted rugs'] };
  }

  if (parts[0] === 'products' && parts[1]) {
    const routeSlug = parts[1].replace(/^\d+-/, '').toLowerCase();
    const product = storefront?.products?.find(item => item.slug?.toLowerCase() === routeSlug || String(item._id || item.id) === parts[1].split('-')[0]);
    const productName = product?.name || parts[1].replace(/^\d+-/, '').replace(/[-_]+/g, ' ').replace(/\b\w/g, letter => letter.toUpperCase());
    if (parts[2] === 'reviews') return { title: `Reviews for ${productName} | ${actualBrand}`, description: `Read customer reviews for ${productName} from ${actualBrand}.`, keywords: [productName, 'rug reviews', actualBrand], noindex: true };
    return { title: `${productName} | Handcrafted Rugs | ${actualBrand}`, description: plainDescription(product?.seoDescription || product?.description || `Discover ${productName}, a thoughtfully designed rug from ${actualBrand}. Explore its details, sizes and handcrafted character.`), keywords: [productName, product?.type, product?.category, product?.details?.material, 'handcrafted rugs', actualBrand].filter(Boolean) };
  }

  if (parts[0] === 'pages' && parts[1]) {
    const page = storefront?.pages?.find(item => item.key?.toLowerCase() === parts[1].toLowerCase());
    const pageName = page?.title || parts[1].replace(/[-_]+/g, ' ').replace(/\b\w/g, letter => letter.toUpperCase());
    return { title: `${pageName} | ${actualBrand}`, description: plainDescription(page?.seoDescription || page?.subtitle || page?.body || `Learn more about ${pageName.toLowerCase()} at ${actualBrand}.`), keywords: [pageName, actualBrand, 'rugs'] };
  }

  const fixed = {
    contact: { title: `Contact Us | ${actualBrand}`, description: `Get in touch with ${actualBrand} for help choosing rugs, orders or general enquiries.`, keywords: ['contact', actualBrand, 'rugs'] },
    cart: { title: `Shopping Bag | ${actualBrand}`, description: `Review the rugs in your ${actualBrand} shopping bag.`, keywords: [actualBrand, 'shopping bag', 'rugs'], noindex: true },
    checkout: { title: `Checkout | ${actualBrand}`, description: `Complete your ${actualBrand} order securely.`, keywords: [actualBrand, 'checkout'], noindex: true }
  };
  return fixed[parts[0]] || { title: `Page Not Found | ${brand}`, description: baseDescription, noindex: true };
}

export function seoMiddleware(getApiBase = () => 'https://basic-darkgray-woodcock-69.hostingersite.com/') {
  const metadataCache = new Map();
  return async (req, res, next) => {
    if (req.method !== 'GET' || !req.headers.accept?.includes('text/html')) return next();
    const requestUrl = new URL(req.url || '/', 'http://localhost');
    const pathname = requestUrl.pathname;
    console.log(`SEO Middleware: ${requestUrl}`);
    const cleanPath = getCleanRoute(pathname);
    if (cleanPath !== pathname) {
      res.statusCode = 301;
      res.setHeader('Location', `${cleanPath}${requestUrl.search}`);
      res.end();
      return;
    }
    let storefront = null;
    const productMatch = pathname.match(/^\/products\/([^/]+)/i);
    const shouldLoadStorefront = pathname === '/' || /^\/(collections|pages)\//i.test(pathname);
    const cacheKey = productMatch ? `product:${productMatch[1]}` : shouldLoadStorefront ? 'storefront' : '';
    const cached = cacheKey ? metadataCache.get(cacheKey) : null;
    if (cached && cached.expiresAt > Date.now()) {
      storefront = cached.data;
    } else if (cacheKey) {
      try {
        const apiBase = getApiBase().replace(/\/$/, '');
        const productRouteValue = productMatch?.[1] || '';
        const objectIdPrefix = productRouteValue.match(/^([a-f\d]{24})-/i)?.[1];
        const productLookup = objectIdPrefix || productRouteValue.replace(/^\d+-/, '');
        const endpoint = productMatch
          ? `/api/storefront/product/${encodeURIComponent(productLookup)}`
          : '/api/storefront';
        const response = await fetch(`${apiBase}${endpoint}`, { signal: AbortSignal.timeout(1800) });
        if (response.ok) {
          const data = await response.json();
          if (productMatch) {
            const settingsResponse = await fetch(`${apiBase}/api/storefront`, { signal: AbortSignal.timeout(1800) }).catch(() => null);
            const settingsData = settingsResponse?.ok ? await settingsResponse.json().catch(() => ({})) : {};
            storefront = { ...settingsData, products: data.product ? [data.product] : [] };
          } else {
            storefront = data;
          }
          metadataCache.set(cacheKey, { data: storefront, expiresAt: Date.now() + 30000 });
        }
      } catch { /* Keep route-slug metadata as a fallback while the API is unavailable. */ }
    }
    const metadata = getPageMetadata(pathname, storefront);
    const forwardedHost = req.headers['x-forwarded-host']?.split(',')[0]?.trim();
    const requestHost = forwardedHost || req.headers.host || 'localhost';
    const forwardedProto = req.headers['x-forwarded-proto']?.split(',')[0]?.trim();
    const requestProto = forwardedProto || (req.socket?.encrypted ? 'https' : 'http');
    const siteUrl = process.env.SITE_URL || process.env.VITE_SITE_URL || `${requestProto}://${requestHost}`;
    const canonical = new URL(pathname, `${siteUrl.replace(/\/$/, '')}/`).href;
    const settings = storefront?.settings || {};
    const verification = settings.seo?.googleSiteVerification || settings.brand?.googleSiteVerification || process.env.GOOGLE_SITE_VERIFICATION || '';
    const favicon = settings.brand?.favicon || settings.brand?.logoImage || '/favicon.svg';
    const keywords = [...new Set((metadata.keywords || []).map(item => plainDescription(item)).filter(Boolean))].join(', ');
    console.log(metadata, "metadata");
    const originalEnd = res.end;
    res.end = function (body, ...args) {
      if (typeof body === 'string' || Buffer.isBuffer(body)) {
        let html = body.toString();
        const title = escapeHtml(metadata.title);
        const description = escapeHtml(metadata.description);
        const escapedCanonical = escapeHtml(canonical);
        const escapedKeywords = escapeHtml(keywords);
        const escapedSiteName = escapeHtml(settings.brand?.companyName || settings.brand?.logoText || brand);
        const escapedFavicon = escapeHtml(favicon);
        html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${title}</title>`);
        html = html.replace(/<meta name="description"[^>]*>/i, `<meta name="description" content="${description}" />`);
        html = html.replace(/<meta name="keywords"[^>]*>/i, `<meta name="keywords" content="${escapedKeywords}" />`);
        html = html.replace(/<meta name="robots"[^>]*>/i, `<meta name="robots" content="${metadata.noindex ? 'noindex, follow' : 'index, follow'}" />`);
        html = html.replace(/<meta property="og:title"[^>]*>/i, `<meta property="og:title" content="${title}" />`);
        html = html.replace(/<meta property="og:description"[^>]*>/i, `<meta property="og:description" content="${description}" />`);
        html = html.replace(/<meta property="og:url"[^>]*>/i, `<meta property="og:url" content="${escapedCanonical}" />`);
        html = html.replace(/<meta property="og:site_name"[^>]*>/i, `<meta property="og:site_name" content="${escapedSiteName}" />`);
        html = html.replace(/<link rel="canonical"[^>]*>/i, `<link rel="canonical" href="${escapedCanonical}" />`);
        html = html.replace(/<link rel="alternate" hreflang="en"[^>]*>/i, `<link rel="alternate" hreflang="en" href="${escapedCanonical}" />`);
        html = html.replace(/<link rel="icon"[^>]*>/i, `<link rel="icon" href="${escapedFavicon}" />`);
        if (verification) {
          const tag = `<meta name="google-site-verification" content="${escapeHtml(verification)}" />`;
          html = /<meta name="google-site-verification"[^>]*>/i.test(html)
            ? html.replace(/<meta name="google-site-verification"[^>]*>/i, tag)
            : html.replace(/<\/head>/i, `    ${tag}\n</head>`);
        }
        html = html.replace(/<meta name="twitter:title"[^>]*>/i, `<meta name="twitter:title" content="${title}" />`);
        html = html.replace(/<meta name="twitter:description"[^>]*>/i, `<meta name="twitter:description" content="${description}" />`);
        body = html;
      }
      return originalEnd.call(this, body, ...args);
    };
    next();
  };
}

// Production entry point: serve the built SPA and inject route metadata into HTML.
import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const serverFile = fileURLToPath(import.meta.url);

export function startProductionServer() {
  const root = path.dirname(serverFile);
  const dist = path.join(root, 'dist');
  const mime = {
    '.css': 'text/css; charset=utf-8', '.html': 'text/html; charset=utf-8',
    '.ico': 'image/x-icon', '.jpeg': 'image/jpeg', '.jpg': 'image/jpeg',
    '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
    '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp',
    '.woff': 'font/woff', '.woff2': 'font/woff2'
  };
  const seo = seoMiddleware(() => process.env.VITE_API_URL || 'https://basic-darkgray-woodcock-69.hostingersite.com');
  const server = createServer((req, res) => {
    const deliver = async () => {
      let pathname;
      try { pathname = decodeURIComponent(new URL(req.url || '/', 'http://localhost').pathname); }
      catch { res.writeHead(400).end('Invalid URL'); return; }
      const relative = pathname.replace(/^[/\\]+/, '');
      const file = path.resolve(dist, relative);
      if (file !== dist && !file.startsWith(`${dist}${path.sep}`)) { res.writeHead(403).end('Forbidden'); return; }
      try {
        const info = await stat(file);
        if (info.isFile()) {
          res.setHeader('Content-Type', mime[path.extname(file).toLowerCase()] || 'application/octet-stream');
          res.setHeader('Cache-Control', /[.-][a-f\d]{8,}[.-]/i.test(path.basename(file)) ? 'public, max-age=31536000, immutable' : 'public, max-age=3600');
          res.writeHead(200);
          if (req.method === 'HEAD') res.end(); else createReadStream(file).pipe(res);
          return;
        }
      } catch { /* SPA routes fall back to the built document. */ }
      if (!req.headers.accept?.includes('text/html')) { res.writeHead(404).end('Not found'); return; }
      try {
        const html = await readFile(path.join(dist, 'index.html'));
        res.statusCode = 200;
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.end(req.method === 'HEAD' ? undefined : html);
      } catch {
        res.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Production build is missing. Run npm run build first.');
      }
    };
    if (req.method === 'GET' || req.method === 'HEAD') seo(req, res, () => { void deliver(); });
    else res.writeHead(405, { Allow: 'GET, HEAD' }).end('Method not allowed');
  });
  const port = Number(process.env.PORT || 3000);
  server.listen(port, '0.0.0.0', () => console.log(`Tanu Rugs frontend listening on port ${port}`));
}

const isDirectEntry = process.argv[1] && path.resolve(process.argv[1]) === serverFile;
if (isDirectEntry) startProductionServer();
