import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 10000;
const MARKETPLACE = process.env.EBAY_MARKETPLACE_ID || 'EBAY_PL';
const API_HOST = process.env.EBAY_API_HOST || 'api.ebay.com';

app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));
// Allows the downloaded standalone HTML file (file://) to call this public API.
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

// Basic per-IP limit to reduce accidental or automated API abuse.
const hits = new Map();
app.use('/api/', (req, res, next) => {
  const now = Date.now();
  const key = req.ip;
  const entry = hits.get(key) || { count: 0, reset: now + 60_000 };
  if (now > entry.reset) { entry.count = 0; entry.reset = now + 60_000; }
  entry.count += 1;
  hits.set(key, entry);
  if (entry.count > 25) return res.status(429).json({ error: 'Za dużo wyszukiwań z tego adresu. Spróbuj ponownie za minutę.' });
  next();
});

let tokenCache = { value: null, expires: 0 };
async function ebayToken() {
  const id = process.env.EBAY_CLIENT_ID;
  const secret = process.env.EBAY_CLIENT_SECRET;
  if (!id || !secret) throw new Error('Administrator nie skonfigurował jeszcze kluczy eBay na serwerze.');
  if (tokenCache.value && Date.now() < tokenCache.expires) return tokenCache.value;
  const basic = Buffer.from(`${id}:${secret}`).toString('base64');
  const response = await fetch(`https://${API_HOST}/identity/v1/oauth2/token`, {
    method: 'POST',
    headers: { Authorization: `Basic ${basic}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'client_credentials', scope: 'https://api.ebay.com/oauth/api_scope' })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error_description || `Nie udało się uzyskać tokenu eBay (HTTP ${response.status}).`);
  tokenCache = { value: data.access_token, expires: Date.now() + Math.max(60, (data.expires_in || 7200) - 90) * 1000 };
  return tokenCache.value;
}

function clean(value = '') { return String(value).replace(/[<>]/g, '').trim().slice(0, 100); }
function matchesCard(item, card) {
  const title = (item.title || '').toLocaleLowerCase();
  const name = card.name.toLocaleLowerCase();
  const number = card.number.toLocaleLowerCase().replace(/\s/g, '');
  if (name && !title.includes(name)) return false;
  if (number) {
    const compact = title.replace(/\s/g, '');
    const [a, b] = number.split('/');
    if (!(compact.includes(number) || (a && b && (compact.includes(`${a}/${b}`) || compact.includes(`${a}${b}`))))) return false;
  }
  return true;
}

app.get('/api/health', (req, res) => res.json({ ok: true, source: 'eBay Browse API', marketplace: MARKETPLACE }));

app.post('/api/search', async (req, res) => {
  try {
    const card = {
      name: clean(req.body?.name), number: clean(req.body?.number),
      set: clean(req.body?.set), variant: clean(req.body?.variant),
      language: clean(req.body?.language), game: clean(req.body?.game)
    };
    if (!card.name && !card.number) return res.status(400).json({ error: 'Nie udało się odczytać nazwy ani numeru karty.' });
    const gameTerm = card.game === 'naruto' ? 'Naruto Mythos TCG' : 'Pokemon TCG';
    const query = [gameTerm, card.name, card.number, card.set, card.variant, card.language].filter(Boolean).join(' ');
    const token = await ebayToken();
    const url = new URL('https://api.ebay.com/buy/browse/v1/item_summary/search');
    url.searchParams.set('q', query);
    url.searchParams.set('limit', '50');
    url.searchParams.set('sort', 'price');
    url.searchParams.set('filter', 'buyingOptions:{FIXED_PRICE}');
    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${token}`,
        'X-EBAY-C-MARKETPLACE-ID': MARKETPLACE,
        'Accept-Language': MARKETPLACE === 'EBAY_PL' ? 'pl-PL' : 'en-US'
      }
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const message = data.errors?.[0]?.message || `Wyszukiwanie eBay nie powiodło się (HTTP ${response.status}).`;
      throw new Error(message);
    }
    const all = (data.itemSummaries || []).map(item => ({
      title: item.title || 'Oferta bez tytułu',
      price: Number(item.price?.value), currency: item.price?.currency || 'PLN',
      shipping: item.shippingOptions?.[0]?.shippingCost?.value != null ? Number(item.shippingOptions[0].shippingCost.value) : null,
      shippingCurrency: item.shippingOptions?.[0]?.shippingCost?.currency || item.price?.currency || 'PLN',
      image: item.image?.imageUrl || item.thumbnailImages?.[0]?.imageUrl || '',
      url: item.itemWebUrl || '', condition: item.condition || 'Nie podano',
      seller: item.seller?.username || '', location: item.itemLocation?.country || ''
    })).filter(item => item.url && Number.isFinite(item.price));
    const strict = all.filter(item => matchesCard(item, card));
    const results = strict.length ? strict : all;
    res.json({
      card, query, source: 'eBay Browse API', marketplace: MARKETPLACE,
      fetchedAt: new Date().toISOString(), strictMatch: strict.length > 0,
      total: results.length, items: results.slice(0, 30),
      note: strict.length
        ? 'Wyniki zawierają dopasowanie nazwy i numeru. Porównaj jeszcze zdjęcie, serię, język i stan.'
        : 'Nie znaleziono pewnego dopasowania nazwy i numeru. Pokazujemy podobne oferty — nie oznacza to, że są identyczne.'
    });
  } catch (error) {
    res.status(502).json({ error: error.message || 'Nie udało się pobrać aktualnych ofert.' });
  }
});

app.use(express.static(__dirname));
app.listen(PORT, () => console.log(`CardValue uruchomione na porcie ${PORT}; marketplace=${MARKETPLACE}`));
