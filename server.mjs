import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import dns from 'node:dns/promises';
import { DatabaseSync } from 'node:sqlite';

const ROOT = dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 4173);
const DB_PATH = resolve(ROOT, process.env.DB_PATH || './data/radar.sqlite');
const PUBLIC_DIR = join(ROOT, 'public');
const MAX_ADS_PER_RUN = Number(process.env.MAX_ADS_PER_RUN || 50);
const LANDING_TIMEOUT_MS = Number(process.env.LANDING_TIMEOUT_MS || 7000);
const COLLECTOR_MODE = process.env.COLLECTOR_MODE || 'demo';

await mkdir(dirname(DB_PATH), { recursive: true });
const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA foreign_keys = ON;');
db.exec(`
CREATE TABLE IF NOT EXISTS advertisers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  ads_library_url TEXT NOT NULL UNIQUE,
  page_identifier TEXT,
  country TEXT DEFAULT 'BR',
  niche TEXT DEFAULT 'Não classificado',
  monitoring_status TEXT NOT NULL DEFAULT 'active',
  keywords TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL,
  last_successful_collection TEXT
);
CREATE TABLE IF NOT EXISTS ads (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  library_id TEXT NOT NULL UNIQUE,
  advertiser_id INTEGER NOT NULL REFERENCES advertisers(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'active',
  start_date TEXT,
  first_seen_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL,
  format TEXT,
  primary_text TEXT,
  headline TEXT,
  cta TEXT,
  landing_page_url TEXT,
  media_urls TEXT NOT NULL DEFAULT '[]',
  content_hash TEXT,
  creative_family TEXT,
  raw_json TEXT NOT NULL DEFAULT '{}'
);
CREATE TABLE IF NOT EXISTS ad_snapshots (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ad_id INTEGER NOT NULL REFERENCES ads(id) ON DELETE CASCADE,
  collected_at TEXT NOT NULL,
  observed_status TEXT NOT NULL,
  copy_observed TEXT,
  landing_page_observed TEXT,
  media_observed TEXT NOT NULL DEFAULT '[]',
  raw_json TEXT NOT NULL DEFAULT '{}',
  UNIQUE(ad_id, collected_at)
);
CREATE TABLE IF NOT EXISTS landing_pages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ad_id INTEGER REFERENCES ads(id) ON DELETE SET NULL,
  original_url TEXT NOT NULL,
  final_url TEXT,
  domain TEXT,
  title TEXT,
  headline TEXT,
  price REAL,
  previous_price REAL,
  cta TEXT,
  payment_methods TEXT,
  social_proof TEXT,
  guarantee TEXT,
  faq TEXT,
  structure_summary TEXT,
  analyzed_at TEXT NOT NULL,
  screenshot_path TEXT,
  risk_flags TEXT NOT NULL DEFAULT '[]'
);
CREATE TABLE IF NOT EXISTS creative_families (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  advertiser_id INTEGER NOT NULL REFERENCES advertisers(id) ON DELETE CASCADE,
  internal_name TEXT NOT NULL,
  hook TEXT,
  angle TEXT,
  format TEXT,
  variation_count INTEGER NOT NULL DEFAULT 0,
  first_seen_at TEXT,
  last_seen_at TEXT,
  UNIQUE(advertiser_id, internal_name)
);
CREATE TABLE IF NOT EXISTS opportunity_scores (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  advertiser_id INTEGER NOT NULL REFERENCES advertisers(id) ON DELETE CASCADE,
  total_score REAL NOT NULL,
  components TEXT NOT NULL DEFAULT '{}',
  justifications TEXT NOT NULL DEFAULT '{}',
  calculated_at TEXT NOT NULL,
  confidence TEXT NOT NULL DEFAULT 'medium'
);
CREATE TABLE IF NOT EXISTS collection_runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  advertiser_id INTEGER NOT NULL REFERENCES advertisers(id) ON DELETE CASCADE,
  started_at TEXT NOT NULL,
  finished_at TEXT,
  source TEXT NOT NULL,
  collected_count INTEGER NOT NULL DEFAULT 0,
  new_count INTEGER NOT NULL DEFAULT 0,
  updated_count INTEGER NOT NULL DEFAULT 0,
  removed_count INTEGER NOT NULL DEFAULT 0,
  errors TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'running',
  summary TEXT
);
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`);

const now = () => new Date().toISOString();
const json = (value, fallback) => {
  try { return JSON.parse(value ?? ''); } catch { return fallback; }
};
const safeJson = (value, fallback = {}) => JSON.stringify(value ?? fallback);
const hash = (value) => createHash('sha256').update(String(value)).digest('hex').slice(0, 24);
const normalize = (value = '') => String(value).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const toNumber = (value) => value == null || value === '' ? null : Number(String(value).replace(',', '.').replace(/[^\d.]/g, '')) || null;

function getSetting(key, fallback) {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
  return row ? json(row.value, fallback) : fallback;
}
function setSetting(key, value) {
  db.prepare('INSERT INTO settings(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, safeJson(value));
}
if (!db.prepare('SELECT 1 FROM settings WHERE key = ?').get('score_weights')) {
  setSetting('score_weights', { longevity: 20, uniqueCreatives: 15, testingFrequency: 15, offerSimplicity: 15, margin: 15, demand: 10, risk: 10 });
  setSetting('keywords', ['curso', 'automação', 'template', 'produtividade']);
}
if (!db.prepare('SELECT 1 FROM advertisers LIMIT 1').get()) {
  db.prepare('INSERT INTO advertisers(name, ads_library_url, page_identifier, country, niche, keywords, created_at) VALUES(?,?,?,?,?,?,?)')
    .run('Demo · Ateliê de Rotina', 'https://example.com/meta-ads-library/atelie-de-rotina', 'demo-atelie-de-rotina', 'BR', 'produtividade', safeJson(['produtividade', 'hábitos', 'template']), now());
}

function rowAdvertiser(row) {
  return { ...row, keywords: json(row.keywords, []) };
}
function rowAd(row) {
  return { ...row, media_urls: json(row.media_urls, []), raw_json: json(row.raw_json, {}) };
}
function rowScore(row) {
  return row ? { ...row, components: json(row.components, {}), justifications: json(row.justifications, {}) } : null;
}

function isPrivateIp(address) {
  if (/^(127\.|10\.|192\.168\.|169\.254\.)/.test(address)) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(address)) return true;
  if (address === '::1' || address.startsWith('fc') || address.startsWith('fd') || address.startsWith('fe80:')) return true;
  return false;
}
async function assertSafeUrl(rawUrl) {
  let parsed;
  try { parsed = new URL(rawUrl); } catch { throw new Error('URL inválida'); }
  if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('Apenas URLs HTTP/HTTPS são permitidas');
  const hostname = parsed.hostname.toLowerCase();
  if (hostname === 'localhost' || hostname.endsWith('.local') || hostname.endsWith('.internal')) throw new Error('Host local não permitido');
  if (isPrivateIp(hostname)) throw new Error('IP privado ou de metadata não permitido');
  try {
    const addresses = await dns.lookup(hostname, { all: true });
    if (addresses.some(({ address }) => isPrivateIp(address))) throw new Error('Host resolve para rede privada');
  } catch (error) {
    if (error.message.includes('privada')) throw error;
    throw new Error('Não foi possível validar o domínio');
  }
  return parsed;
}
async function fetchSafe(rawUrl) {
  let current = await assertSafeUrl(rawUrl);
  for (let i = 0; i < 4; i += 1) {
    const response = await fetch(current, { redirect: 'manual', signal: AbortSignal.timeout(LANDING_TIMEOUT_MS), headers: { 'user-agent': 'RadarDeOportunidades/0.1 (coleta responsável)' } });
    if (![301, 302, 303, 307, 308].includes(response.status)) return { response, url: current.toString() };
    const location = response.headers.get('location');
    if (!location) return { response, url: current.toString() };
    current = await assertSafeUrl(new URL(location, current).toString());
  }
  throw new Error('Redirecionamentos em excesso');
}

function demoAds(advertiser, variant = 'stable') {
  const base = hash(advertiser.ads_library_url);
  const common = {
    advertiser: advertiser.name,
    landing_page_url: 'https://example.com/radar-demo',
    media_urls: [`https://images.example.com/${base}-thumb.jpg`],
    format: 'video',
    cta: 'Saiba mais',
    start_date: '2026-05-12'
  };
  const ads = [
    { library_id: `${base}-001`, primary_text: 'Organize sua rotina com um método simples e aplicável em poucos minutos.', headline: 'Mais clareza para executar', family: 'Método de clareza', angle: 'produtividade prática' },
    { library_id: `${base}-002`, primary_text: 'Pare de começar de novo. Um sistema leve para transformar intenção em hábito.', headline: 'O sistema que cabe no dia real', family: 'Método de clareza', angle: 'redução de fricção' },
    { library_id: `${base}-003`, primary_text: 'Aulas curtas, templates e um passo a passo para sair do improviso.', headline: 'Comece pelo essencial', family: 'Kit de implementação', angle: 'entrega guiada' }
  ];
  if (variant === 'drift') {
    ads.shift();
    ads.push({ library_id: `${base}-004`, primary_text: 'Uma biblioteca prática para testar sua próxima rotina sem complicar.', headline: 'Teste uma nova forma de trabalhar', family: 'Kit de implementação', angle: 'experimentação' });
  }
  return ads.map((ad) => ({ ...common, ...ad, raw_json: { source: 'demo', observed_at: now() } }));
}

function extractText(html, tag) {
  const match = html.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i'));
  return match ? match[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 500) : null;
}
function analyzeHtml(url, html, finalUrl = url) {
  const body = html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ');
  const visible = body.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const prices = [...visible.matchAll(/(?:R\$|US\$|€|£)\s?([\d.,]+)/g)].map((m) => toNumber(m[1])).filter(Boolean);
  const ctaMatch = visible.match(/\b(comprar|garantir|quero|começar|inscrever|assinar|saiba mais|ver oferta)\b/i);
  const riskFlags = [];
  if (/resultado garantido|sem risco|enriqueça|cura/i.test(visible)) riskFlags.push('claim potencialmente sensível');
  if (/pixel|facebook|meta/i.test(html)) riskFlags.push('rastreamento de terceiros observado');
  return { original_url: url, final_url: finalUrl, domain: new URL(finalUrl).hostname, title: extractText(html, 'title'), headline: extractText(html, 'h1'), price: prices[0] ?? null, previous_price: prices[1] ?? null, cta: ctaMatch?.[1] ?? null, payment_methods: /pix/i.test(visible) ? 'Pix observado' : null, social_proof: /depoimento|avaliaç|clientes/i.test(visible) ? 'Prova social mencionada' : null, guarantee: /garantia|dias para testar/i.test(visible) ? 'Garantia mencionada' : null, faq: /perguntas frequentes|faq/i.test(visible) ? 'FAQ observado' : null, structure_summary: `Página com aproximadamente ${Math.max(1, (body.match(/<section|<form|<article/gi) || []).length)} blocos estruturais`, risk_flags: riskFlags };
}
function demoLandingAnalysis(url) {
  return { original_url: url, final_url: url, domain: new URL(url).hostname, title: 'Método de clareza para executar melhor', headline: 'Mais clareza para executar', price: 97, previous_price: 197, cta: 'Saiba mais', payment_methods: 'Pix e cartão (inferência de oferta)', social_proof: 'Depoimentos não verificados (sinal textual)', guarantee: 'Garantia mencionada na copy observada', faq: 'Não observado', structure_summary: 'Landing page curta: promessa → benefícios → prova → CTA', risk_flags: ['validar claims e prova social'] };
}
async function analyzeLanding(url, mode) {
  if (mode === 'demo' || url.includes('example.com')) return demoLandingAnalysis(url);
  const { response, url: finalUrl } = await fetchSafe(url);
  if (!response.ok) throw new Error(`Landing page respondeu HTTP ${response.status}`);
  const html = (await response.text()).slice(0, 1_000_000);
  return analyzeHtml(url, html, finalUrl);
}

function familyName(ad) { return ad.family || `Família ${hash(normalize(ad.primary_text).slice(0, 80))}`; }
function upsertLanding(adId, analysis) {
  db.prepare(`INSERT INTO landing_pages(ad_id, original_url, final_url, domain, title, headline, price, previous_price, cta, payment_methods, social_proof, guarantee, faq, structure_summary, analyzed_at, risk_flags)
    VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(adId, analysis.original_url, analysis.final_url, analysis.domain, analysis.title, analysis.headline, analysis.price, analysis.previous_price, analysis.cta, analysis.payment_methods, analysis.social_proof, analysis.guarantee, analysis.faq, analysis.structure_summary, now(), safeJson(analysis.risk_flags, []));
}
function scoreAdvertiser(advertiserId) {
  const advertiser = db.prepare('SELECT * FROM advertisers WHERE id = ?').get(advertiserId);
  const ads = db.prepare('SELECT * FROM ads WHERE advertiser_id = ?').all(advertiserId).map(rowAd);
  const active = ads.filter((ad) => ad.status === 'active');
  const families = db.prepare('SELECT * FROM creative_families WHERE advertiser_id = ?').all(advertiserId);
  const snapshots = db.prepare('SELECT COUNT(*) AS count FROM ad_snapshots s JOIN ads a ON a.id=s.ad_id WHERE a.advertiser_id=?').get(advertiserId).count;
  const weights = getSetting('score_weights', { longevity: 20, uniqueCreatives: 15, testingFrequency: 15, offerSimplicity: 15, margin: 15, demand: 10, risk: 10 });
  const days = active.length ? Math.max(...active.map((ad) => Math.floor((Date.now() - new Date(ad.first_seen_at).getTime()) / 86400000))) : 0;
  const longevity = Math.min(100, Math.round(days / 90 * 100));
  const uniqueCreatives = Math.min(100, Math.round(active.length / 8 * 100));
  const testingFrequency = Math.min(100, Math.round((active.length + snapshots / 3) / 10 * 100));
  const offerSimplicity = Math.min(100, Math.round((families.length ? 65 : 40) + (active.some((ad) => /template|aulas|kit/i.test(ad.primary_text || '')) ? 20 : 0)));
  const margin = Math.min(100, Math.round((active.some((ad) => /curso|método|template|aulas/i.test(ad.primary_text || '')) ? 78 : 45)));
  const demand = Math.min(100, Math.round((active.length / 5) * 70 + (families.length > 1 ? 30 : 0)));
  const risks = db.prepare('SELECT risk_flags FROM landing_pages l JOIN ads a ON a.id=l.ad_id WHERE a.advertiser_id=? ORDER BY l.id DESC LIMIT 10').all(advertiserId).flatMap((r) => json(r.risk_flags, []));
  const risk = Math.max(0, 100 - Math.min(100, risks.length * 25));
  const rawComponents = { longevity, uniqueCreatives, testingFrequency, offerSimplicity, margin, demand, risk };
  const totalWeight = Object.values(weights).reduce((sum, value) => sum + Number(value || 0), 0) || 100;
  const total = Math.round(Object.entries(rawComponents).reduce((sum, [key, value]) => sum + value * (Number(weights[key] || 0) / totalWeight), 0));
  const justifications = {
    observed: [`${active.length} anúncios ativos observados`, `${families.length} famílias criativas`, `${snapshots} snapshots registrados`, days ? `maior longevidade observada: ${days} dias` : 'longevidade ainda não observada'],
    inferences: ['formato e linguagem sugerem entrega digital ou automatizável', 'a quantidade de criativos é um sinal de operação, não prova de lucro'],
    questions: ['validar ticket e margem real', 'confirmar origem da prova social e claims', 'verificar custo de aquisição antes de testar'],
    confidence: active.length >= 3 && snapshots >= 2 ? 'alta' : 'média'
  };
  const calculatedAt = now();
  db.prepare('INSERT INTO opportunity_scores(advertiser_id,total_score,components,justifications,calculated_at,confidence) VALUES(?,?,?,?,?,?)').run(advertiserId, total, safeJson(rawComponents), safeJson(justifications), calculatedAt, justifications.confidence);
  return { total_score: total, components: rawComponents, justifications, calculated_at: calculatedAt, confidence: justifications.confidence };
}

async function collectAdvertiser(advertiserId, options = {}) {
  const advertiser = db.prepare('SELECT * FROM advertisers WHERE id = ?').get(advertiserId);
  if (!advertiser) throw new Error('Anunciante não encontrado');
  const started = now();
  const run = db.prepare('INSERT INTO collection_runs(advertiser_id,started_at,source,status) VALUES(?,?,?,?)').run(advertiserId, started, options.mode || COLLECTOR_MODE, 'running');
  const runId = Number(run.lastInsertRowid);
  let collected = [];
  const errors = [];
  try {
    const mode = options.mode || COLLECTOR_MODE;
    if (mode === 'demo') collected = demoAds(advertiser, options.variant || 'stable');
    else throw new Error('Coleta pública HTTP não extrai anúncios da Ads Library de forma confiável. Use demo ou instale/configure um coletor Playwright assistido; bloqueios e CAPTCHA não são contornados.');
    collected = collected.slice(0, Math.max(1, Math.min(MAX_ADS_PER_RUN, Number(options.limit || MAX_ADS_PER_RUN))));
    const collectedAt = now();
    const previous = db.prepare('SELECT * FROM ads WHERE advertiser_id = ?').all(advertiserId);
    const seen = new Set();
    let newCount = 0; let updatedCount = 0;
    db.exec('BEGIN');
    try {
      for (const item of collected) {
        const contentHash = hash([normalize(item.primary_text), normalize(item.headline), item.landing_page_url, item.format].join('|'));
        const family = familyName(item);
        const existing = db.prepare('SELECT * FROM ads WHERE library_id = ?').get(item.library_id);
        let adId;
        if (existing) {
          db.prepare(`UPDATE ads SET advertiser_id=?, status='active', last_seen_at=?, format=?, primary_text=?, headline=?, cta=?, landing_page_url=?, media_urls=?, content_hash=?, creative_family=?, raw_json=? WHERE library_id=?`)
            .run(advertiserId, collectedAt, item.format, item.primary_text, item.headline, item.cta, item.landing_page_url, safeJson(item.media_urls, []), contentHash, family, safeJson(item.raw_json), item.library_id);
          adId = existing.id; updatedCount += 1;
        } else {
          const inserted = db.prepare(`INSERT INTO ads(library_id,advertiser_id,status,start_date,first_seen_at,last_seen_at,format,primary_text,headline,cta,landing_page_url,media_urls,content_hash,creative_family,raw_json) VALUES(?,?, 'active', ?,?,?,?,?,?,?,?,?,?,?,?)`)
            .run(item.library_id, advertiserId, item.start_date || collectedAt.slice(0, 10), collectedAt, collectedAt, item.format, item.primary_text, item.headline, item.cta, item.landing_page_url, safeJson(item.media_urls, []), contentHash, family, safeJson(item.raw_json));
          adId = Number(inserted.lastInsertRowid); newCount += 1;
        }
        seen.add(item.library_id);
        db.prepare('INSERT INTO ad_snapshots(ad_id,collected_at,observed_status,copy_observed,landing_page_observed,media_observed,raw_json) VALUES(?,?,?,?,?,?,?)').run(adId, collectedAt, 'active', item.primary_text, item.landing_page_url, safeJson(item.media_urls, []), safeJson(item.raw_json));
        const landing = await analyzeLanding(item.landing_page_url, mode).catch((error) => { errors.push(`${item.library_id}: landing page: ${error.message}`); return null; });
        if (landing) upsertLanding(adId, landing);
        const familyRow = db.prepare('SELECT id FROM creative_families WHERE advertiser_id=? AND internal_name=?').get(advertiserId, family);
        if (familyRow) db.prepare('UPDATE creative_families SET variation_count=variation_count+1,last_seen_at=?,hook=?,angle=?,format=? WHERE id=?').run(collectedAt, item.primary_text?.slice(0, 80), item.angle, item.format, familyRow.id);
        else db.prepare('INSERT INTO creative_families(advertiser_id,internal_name,hook,angle,format,variation_count,first_seen_at,last_seen_at) VALUES(?,?,?,?,?,?,?,?)').run(advertiserId, family, item.primary_text?.slice(0, 80), item.angle, item.format, 1, collectedAt, collectedAt);
      }
      for (const old of previous) if (!seen.has(old.library_id) && old.status === 'active') {
        db.prepare("UPDATE ads SET status='removed' WHERE id=?").run(old.id);
        db.prepare('INSERT INTO ad_snapshots(ad_id,collected_at,observed_status,copy_observed,landing_page_observed,media_observed,raw_json) VALUES(?,?,?,?,?,?,?)').run(old.id, collectedAt, 'removed', old.primary_text, old.landing_page_url, old.media_urls, safeJson({ source: 'collection', reason: 'not observed in current run' }));
      }
      db.exec('COMMIT');
    } catch (error) { db.exec('ROLLBACK'); throw error; }
    const removedCount = previous.filter((old) => !seen.has(old.library_id) && old.status === 'active').length;
    const score = scoreAdvertiser(advertiserId);
    const finished = now();
    db.prepare('UPDATE advertisers SET last_successful_collection=? WHERE id=?').run(finished, advertiserId);
    db.prepare('UPDATE collection_runs SET finished_at=?,collected_count=?,new_count=?,updated_count=?,removed_count=?,errors=?,status=?,summary=? WHERE id=?').run(finished, collected.length, newCount, updatedCount, removedCount, safeJson(errors), 'success', `${collected.length} anúncios observados; ${newCount} novos; ${removedCount} removidos.`, runId);
    return { run_id: runId, collected_count: collected.length, new_count: newCount, updated_count: updatedCount, removed_count: removedCount, errors, score };
  } catch (error) {
    db.prepare('UPDATE collection_runs SET finished_at=?,errors=?,status=?,summary=? WHERE id=?').run(now(), safeJson([...errors, error.message]), 'error', error.message, runId);
    throw error;
  }
}

function getAdvertiserDetail(id) {
  const advertiser = db.prepare('SELECT * FROM advertisers WHERE id=?').get(id);
  if (!advertiser) return null;
  const ads = db.prepare('SELECT * FROM ads WHERE advertiser_id=? ORDER BY status=' + "'active'" + ' DESC, last_seen_at DESC').all(id).map(rowAd);
  const families = db.prepare('SELECT * FROM creative_families WHERE advertiser_id=? ORDER BY variation_count DESC').all(id);
  const landings = db.prepare('SELECT l.* FROM landing_pages l JOIN ads a ON a.id=l.ad_id WHERE a.advertiser_id=? ORDER BY l.analyzed_at DESC').all(id).map((row) => ({ ...row, risk_flags: json(row.risk_flags, []) }));
  const score = rowScore(db.prepare('SELECT * FROM opportunity_scores WHERE advertiser_id=? ORDER BY calculated_at DESC LIMIT 1').get(id));
  const history = db.prepare('SELECT date(started_at) AS date, collected_count, new_count, removed_count, status FROM collection_runs WHERE advertiser_id=? ORDER BY started_at').all(id);
  return { advertiser: rowAdvertiser(advertiser), ads, families, landings, score, history };
}

function csv(rows) {
  if (!rows.length) return '';
  const columns = Object.keys(rows[0]);
  const quote = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`;
  return [columns.join(','), ...rows.map((row) => columns.map((column) => quote(row[column])).join(','))].join('\n');
}
function reportData() {
  const opportunities = db.prepare(`SELECT a.name, a.niche, a.country, s.total_score, s.confidence, s.components, s.justifications, s.calculated_at FROM opportunity_scores s JOIN advertisers a ON a.id=s.advertiser_id WHERE s.id IN (SELECT MAX(id) FROM opportunity_scores GROUP BY advertiser_id) ORDER BY s.total_score DESC`).all().map(rowScore);
  return { generated_at: now(), methodology: 'Sinais observados e inferências separadas; quantidade de anúncios não é prova de lucro.', opportunities, advertisers: db.prepare('SELECT * FROM advertisers ORDER BY name').all().map(rowAdvertiser), ads: db.prepare('SELECT * FROM ads ORDER BY advertiser_id, last_seen_at DESC').all().map(rowAd), collection_runs: db.prepare('SELECT * FROM collection_runs ORDER BY started_at DESC').all().map((r) => ({ ...r, errors: json(r.errors, []) })) };
}

function send(res, status, body, headers = {}) { res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', ...headers }); res.end(typeof body === 'string' ? body : JSON.stringify(body)); }
function notFound(res) { send(res, 404, { error: 'Rota não encontrada' }); }
async function body(req) { let data = ''; for await (const chunk of req) data += chunk; return data ? JSON.parse(data) : {}; }
async function api(req, res, url) {
  try {
    if (req.method === 'GET' && url.pathname === '/api/overview') {
      const latestScores = db.prepare('SELECT s.*, a.name, a.niche FROM opportunity_scores s JOIN advertisers a ON a.id=s.advertiser_id WHERE s.id IN (SELECT MAX(id) FROM opportunity_scores GROUP BY advertiser_id) ORDER BY s.total_score DESC').all().map(rowScore);
      return send(res, 200, { metrics: { advertisers: db.prepare("SELECT COUNT(*) count FROM advertisers WHERE monitoring_status='active'").get().count, activeAds: db.prepare("SELECT COUNT(*) count FROM ads WHERE status='active'").get().count, newAds: db.prepare("SELECT COUNT(*) count FROM ads WHERE date(first_seen_at)=date('now')").get().count, errors: db.prepare("SELECT COUNT(*) count FROM collection_runs WHERE status='error' AND started_at >= datetime('now','-7 day')").get().count }, topOpportunities: latestScores.slice(0, 5), recentRuns: db.prepare('SELECT r.*, a.name FROM collection_runs r JOIN advertisers a ON a.id=r.advertiser_id ORDER BY r.started_at DESC LIMIT 6').all() });
    }
    if (req.method === 'GET' && url.pathname === '/api/advertisers') return send(res, 200, db.prepare('SELECT * FROM advertisers ORDER BY name').all().map(rowAdvertiser));
    if (req.method === 'POST' && url.pathname === '/api/advertisers') {
      const input = await body(req); if (!input.name || !input.ads_library_url) return send(res, 400, { error: 'Nome e URL da Ads Library são obrigatórios' });
      await assertSafeUrl(input.ads_library_url);
      const result = db.prepare('INSERT INTO advertisers(name,ads_library_url,page_identifier,country,niche,keywords,created_at) VALUES(?,?,?,?,?,?,?)').run(String(input.name).trim(), input.ads_library_url, input.page_identifier || null, input.country || 'BR', input.niche || 'Não classificado', safeJson(input.keywords || getSetting('keywords', [])), now());
      return send(res, 201, rowAdvertiser(db.prepare('SELECT * FROM advertisers WHERE id=?').get(Number(result.lastInsertRowid))));
    }
    const advertiserMatch = url.pathname.match(/^\/api\/advertisers\/(\d+)$/);
    if (req.method === 'GET' && advertiserMatch) { const detail = getAdvertiserDetail(Number(advertiserMatch[1])); return detail ? send(res, 200, detail) : notFound(res); }
    const collectMatch = url.pathname.match(/^\/api\/advertisers\/(\d+)\/collect$/);
    if (req.method === 'POST' && collectMatch) return send(res, 200, await collectAdvertiser(Number(collectMatch[1]), await body(req)));
    if (req.method === 'GET' && url.pathname === '/api/opportunities') {
      const rows = db.prepare(`SELECT s.*, a.name, a.niche, a.country FROM opportunity_scores s JOIN advertisers a ON a.id=s.advertiser_id WHERE s.id IN (SELECT MAX(id) FROM opportunity_scores GROUP BY advertiser_id) ORDER BY s.total_score DESC`).all().map(rowScore); return send(res, 200, rows);
    }
    if (req.method === 'GET' && url.pathname === '/api/runs') return send(res, 200, db.prepare('SELECT r.*, a.name FROM collection_runs r JOIN advertisers a ON a.id=r.advertiser_id ORDER BY r.started_at DESC').all().map((r) => ({ ...r, errors: json(r.errors, []) })));
    if (req.method === 'GET' && url.pathname === '/api/settings') return send(res, 200, { score_weights: getSetting('score_weights', {}), keywords: getSetting('keywords', []), collector_mode: COLLECTOR_MODE, max_ads_per_run: MAX_ADS_PER_RUN });
    if (req.method === 'PUT' && url.pathname === '/api/settings') { const input = await body(req); if (input.score_weights) setSetting('score_weights', input.score_weights); if (input.keywords) setSetting('keywords', input.keywords); return send(res, 200, { ok: true, score_weights: getSetting('score_weights', {}), keywords: getSetting('keywords', []) }); }
    if (req.method === 'GET' && url.pathname === '/api/report.json') return send(res, 200, reportData(), { 'content-disposition': 'attachment; filename="radar-report.json"' });
    if (req.method === 'GET' && url.pathname === '/api/report.csv') { const data = reportData().opportunities.map((row) => ({ name: row.name, niche: row.niche, score: row.total_score, confidence: row.confidence, calculated_at: row.calculated_at })); return send(res, 200, csv(data), { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': 'attachment; filename="radar-opportunities.csv"' }); }
    if (req.method === 'GET' && url.pathname === '/api/health') return send(res, 200, { status: 'ok', service: 'radar-de-oportunidades', database: DB_PATH });
    return notFound(res);
  } catch (error) { console.error(`[api] ${error.message}`); return send(res, 400, { error: error.message }); }
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  if (url.pathname.startsWith('/api/')) return api(req, res, url);
  let file = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
  file = resolve(PUBLIC_DIR, file);
  if (!file.startsWith(PUBLIC_DIR) || !existsSync(file)) return notFound(res);
  try { const content = await readFile(file); const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' }; res.writeHead(200, { 'content-type': `${types[extname(file)] || 'application/octet-stream'}; charset=utf-8` }); res.end(content); } catch { notFound(res); }
});

if (process.argv[1] === fileURLToPath(import.meta.url)) server.listen(PORT, () => console.log(`Radar de Oportunidades em http://localhost:${PORT}`));
export { db, server, collectAdvertiser, assertSafeUrl };
