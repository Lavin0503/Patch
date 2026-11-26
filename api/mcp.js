// Patch MCP server (Streamable HTTP, stateless). Endpoint: POST /api/mcp (also /mcp).
const badge = require('./badge.js');
const { parseExternal, toHex } = require('./_convert.js');
const ICONS = require('./_icons.json');

const BASE = 'https://patch-lime.vercel.app/api/badge?';
const STYLES = ['solid', 'soft', 'outline', 'square', 'plastic', 'ftb'];
const SH2P = { flat: 'solid', 'flat-square': 'square', plastic: 'plastic', 'for-the-badge': 'ftb', social: 'solid' };
const SOURCES = {
  discord: 'Discord server member count (id = permanent invite code)', discordonline: 'Discord members online (id = invite code)',
  ghfollowers: 'GitHub followers (id = username)', ghstars: 'GitHub stars (id = owner/repo)', ghforks: 'GitHub forks (id = owner/repo)',
  ghissues: 'GitHub open issues (id = owner/repo)', ghrelease: 'GitHub latest release (id = owner/repo)', ghdownloads: 'GitHub total release downloads (id = owner/repo)',
  ghbuild: 'GitHub Actions build status (id = owner/repo/workflow.yml)', npmdl: 'npm downloads per month (id = package)', npmver: 'npm version (id = package)',
  pypidl: 'PyPI downloads per month (id = package)', crates: 'crates.io downloads (id = crate)', dockerpulls: 'Docker pulls (id = user/image)',
  youtube: 'YouTube subscribers (id = @handle or channel id)', bluesky: 'Bluesky followers (id = handle)', mastodon: 'Mastodon followers (id = user@instance)',
  reddit: 'Reddit subreddit members (id = subreddit)', hnkarma: 'Hacker News karma (id = username)', phvotes: 'Product Hunt upvotes (id = product slug)', phcomments: 'Product Hunt comments (id = product slug)',
};
const LABELS = { discord: 'discord', discordonline: 'discord', ghfollowers: 'followers', ghstars: 'stars', ghforks: 'forks', ghissues: 'issues', ghrelease: 'release', ghdownloads: 'downloads', ghbuild: 'build', npmdl: 'downloads', npmver: 'npm', pypidl: 'downloads', crates: 'downloads', dockerpulls: 'pulls', youtube: 'subscribers', bluesky: 'bluesky', mastodon: 'followers', reddit: 'members', hnkarma: 'karma', phvotes: 'product hunt', phcomments: 'comments' };
const PRES = { status: 'pstatus', playing: 'pplaying', vscode: 'pvscode', intellij: 'pintellij', spotify: 'pspotify', crunchyroll: 'pcrunchy' };
const PDEF = { status: { label: 'currently' }, playing: { label: 'playing', color: '#5865f2' }, vscode: { label: 'coding', color: '#23a7f2', logo: 'visualstudiocode' }, intellij: { label: 'coding', color: '#fe315d', logo: 'intellijidea' }, spotify: { label: 'listening to', color: '#1db954', logo: 'spotify' }, crunchyroll: { label: 'watching', color: '#f47521', logo: 'crunchyroll' } };

function logoSlug(n) {
  if (!n) return null; n = String(n).toLowerCase().trim();
  const v = [n, n.replace(/[^a-z0-9]/g, ''), n.replace(/\./g, 'dot').replace(/\+/g, 'plus').replace(/[^a-z0-9]/g, '')];
  return v.find((x) => ICONS[x]) || null;
}
function buildUrl(o) {
  const p = [], c = (k, v) => p.push(k + '=' + encodeURIComponent(v)), hx = (v, d) => toHex(v) || d;
  if (o.source) { c('source', o.source); c('id', o.id || ''); c('label', o.label || ''); } else { c('label', o.label || ''); c('msg', o.message || ''); }
  c('color', ['ghbuild', 'pstatus'].includes(o.source) ? 'auto' : hx(o.color, '#16a34a').slice(1));
  c('labelColor', hx(o.labelColor, '#1b1740').slice(1));
  c('style', STYLES.includes(o.style) ? o.style : 'solid');
  const slug = logoSlug(o.logo);
  if (slug) { c('logo', slug); if (toHex(o.logoColor)) c('logoColor', toHex(o.logoColor).slice(1)); }
  if (o.dot) { c('dot', '1'); if (toHex(o.dotColor)) c('dotColor', toHex(o.dotColor).slice(1)); if (['pulse', 'blink', 'bounce'].includes(o.animation)) c('anim', o.animation); }
  if (o.fallback) c('fallback', o.fallback);
  if (o.simple) c('simple', '1');
  c('h', { small: 22, medium: 28, large: 36 }[o.size] || 28);
  c('font', ['Inter', 'Serif', 'Mono', 'System'].includes(o.font) ? o.font : 'Inter');
  c('fw', 600); c('rad', Math.min(100, Math.max(0, Number.isFinite(+o.roundness) && o.roundness !== undefined ? +o.roundness : 100))); c('pad', 40); c('fsz', 46);
  if (o.uppercase) c('up', '1'); if (o.gloss) c('grad', '1'); if (o.border) c('bord', '1');
  return BASE + p.join('&');
}
function pack(o, notes) {
  const url = buildUrl(o), alt = (o.alt || ((o.label || '') + ' ' + (o.message || '')).trim() || 'badge').replace(/[\[\]"]/g, '');
  let md = `![${alt}](${url})`, html = `<img src="${url}" alt="${alt}">`;
  if (o.link) { md = `[${md}](${o.link})`; html = `<a href="${o.link}">${html}</a>`; }
  return { url, markdown: md, html, notes: notes || [] };
}
function statusSpec(a) {
  const t = a.type, d = PDEF[t];
  if (!d) throw new Error('type must be one of: ' + Object.keys(PDEF).join(', '));
  const id = String(a.userId || '').trim();
  if (!/^\d{5,25}$/.test(id)) throw new Error('userId must be a Discord user ID (digits only)');
  return { source: PRES[t], id, label: a.label !== undefined ? a.label : d.label, color: a.color || d.color, labelColor: a.labelColor || '#555555', style: a.style, logo: a.hideLogo ? null : d.logo, fallback: a.fallback, simple: !!a.simple, link: a.link, alt: 'Discord ' + t };
}

const STYLE_ENUM = { type: 'string', enum: STYLES, description: 'solid (default), soft, outline, square, plastic, ftb (bold)' };
const TOOLS = [
  { name: 'create_badge', description: 'Create a Patch badge and get ready-to-paste Markdown/HTML. Use fixed text (label + message), or a live source (source + id) such as GitHub stars or Discord members.',
    inputSchema: { type: 'object', properties: {
      label: { type: 'string', description: 'Left text, e.g. "build". Can be empty.' }, message: { type: 'string', description: 'Right text for fixed badges, e.g. "passing". Ignored for live sources.' },
      source: { type: 'string', enum: Object.keys(SOURCES), description: 'Live data source. Omit for fixed text. ' + Object.entries(SOURCES).map(([k, v]) => k + ': ' + v).join('; ') },
      id: { type: 'string', description: 'ID for the live source (see source descriptions).' },
      color: { type: 'string', description: 'Right side color: hex like 16a34a or a name like blue.' }, labelColor: { type: 'string', description: 'Left side color.' },
      style: STYLE_ENUM, logo: { type: 'string', description: 'Brand logo name, e.g. github, discord, npm. Use search_logos to find one.' }, logoColor: { type: 'string' },
      dot: { type: 'boolean', description: 'Show a status dot.' }, dotColor: { type: 'string' }, animation: { type: 'string', enum: ['none', 'pulse', 'blink', 'bounce'], description: 'Dot animation (needs dot=true).' },
      size: { type: 'string', enum: ['small', 'medium', 'large'] }, font: { type: 'string', enum: ['Inter', 'Serif', 'Mono', 'System'] }, roundness: { type: 'number', description: '0 (square) to 100 (pill).' },
      uppercase: { type: 'boolean' }, gloss: { type: 'boolean' }, border: { type: 'boolean' }, link: { type: 'string', description: 'Make the badge clickable: the address it opens.' } } } },
  { name: 'create_status_badge', description: 'Create a Discord presence badge (like StatusBadges.me): online status, game, VS Code, IntelliJ, Spotify or Crunchyroll activity. The user must join discord.gg/lanyard once.',
    inputSchema: { type: 'object', required: ['userId', 'type'], properties: {
      userId: { type: 'string', description: 'Discord user ID (digits).' }, type: { type: 'string', enum: Object.keys(PDEF) },
      label: { type: 'string' }, fallback: { type: 'string', description: 'Text when nothing is active. Default "nothing rn".' }, color: { type: 'string' }, labelColor: { type: 'string' },
      style: STYLE_ENUM, simple: { type: 'boolean', description: 'status type: show online for idle and dnd.' }, hideLogo: { type: 'boolean' }, link: { type: 'string' } } } },
  { name: 'convert_badge', description: 'Convert an existing badge (Shields.io, StatusBadges.me, Badgen, ForTheBadge, Badge Fury, or a GitHub workflow badge; Markdown, HTML or a URL) into a Patch badge.',
    inputSchema: { type: 'object', required: ['badge'], properties: { badge: { type: 'string', description: 'The badge Markdown, HTML or URL.' } } } },
  { name: 'render_svg', description: 'Render a Patch badge to raw SVG text (fixed or live). Pass the same arguments as create_badge, or a url from another tool.',
    inputSchema: { type: 'object', properties: { url: { type: 'string', description: 'A Patch badge URL.' }, label: { type: 'string' }, message: { type: 'string' }, color: { type: 'string' }, labelColor: { type: 'string' }, style: STYLE_ENUM, logo: { type: 'string' }, source: { type: 'string' }, id: { type: 'string' } } } },
  { name: 'search_logos', description: 'Search the 3,000+ brand logos available for badges. Returns logo names to use as the logo argument.',
    inputSchema: { type: 'object', required: ['query'], properties: { query: { type: 'string' }, limit: { type: 'number' } } } },
  { name: 'list_options', description: 'List styles, live sources, status badge types and other options Patch supports.', inputSchema: { type: 'object', properties: {} } },
];

async function callTool(name, a) {
  a = a || {};
  if (name === 'create_badge') {
    if (a.source && !SOURCES[a.source]) throw new Error('unknown source; see list_options');
    if (a.source && !a.id) throw new Error('id is required with a live source');
    const o = Object.assign({}, a); if (o.source && o.label === undefined) o.label = LABELS[o.source] || '';
    const notes = []; if (a.logo && !logoSlug(a.logo)) notes.push('Logo "' + a.logo + '" was not found. Try search_logos.');
    if (o.source === 'youtube' || /^ph/.test(o.source || '')) notes.push('This source needs an API key set on the Patch server.');
    return pack(o, notes);
  }
  if (name === 'create_status_badge') return pack(statusSpec(a), ['The user must join discord.gg/lanyard once so Patch can read their presence.']);
  if (name === 'convert_badge') {
    const r = parseExternal(String(a.badge || ''));
    if (!r) throw new Error('No badge address found. Supported: Shields.io, StatusBadges.me, Badgen, ForTheBadge, Badge Fury, GitHub workflow badges.');
    if (r.kind === 'presence') return pack(statusSpec({ userId: r.id, type: r.ptype, label: r.label === null ? undefined : r.label, fallback: r.fallback || undefined, color: r.color || undefined, labelColor: r.labelColor || undefined, style: SH2P[r.style || 'flat'], simple: r.simple, hideLogo: r.hideLogo, link: r.link || undefined }));
    if (r.kind === 'unsupported') throw new Error('That kind of badge is not supported yet (it needs a data source Patch does not have).');
    const notes = [], lab = r.label !== null ? r.label : (r.lab || '');
    const o = { label: lab, color: r.color || r.pc || (r.kind === 'static' ? '9f9f9f' : undefined), labelColor: r.labelColor || '555555', style: SH2P[r.style || 'flat'] || 'solid', logo: r.logo, logoColor: r.logoColor, link: r.link || undefined };
    if (r.kind === 'static') o.message = r.msg; else { o.source = r.src; o.id = r.id; if (r.label === null) o.label = LABELS[r.src] || ''; if (r.src === 'discord') notes.push('Discord needs an invite code as the id, not a server id.'); }
    if (r.approx) notes.push('Colors are approximate.'); if (r.logo && !logoSlug(r.logo)) notes.push('Logo "' + r.logo + '" was not found.');
    return pack(o, notes);
  }
  if (name === 'render_svg') {
    let url = a.url; if (!url) url = (await callTool('create_badge', a)).url;
    const q = Object.fromEntries(new URL(url).searchParams); let svg = '';
    await badge({ query: q }, { setHeader() {}, status() { return this; }, send(x) { svg = x; } });
    return { svg };
  }
  if (name === 'search_logos') {
    const q = String(a.query || '').toLowerCase().replace(/[^a-z0-9]/g, ''), lim = Math.min(50, Math.max(1, +a.limit || 10));
    const ks = Object.keys(ICONS).filter((k) => k.includes(q));
    ks.sort((x, y) => (x === q ? 0 : x.startsWith(q) ? 1 : 2) - (y === q ? 0 : y.startsWith(q) ? 1 : 2) || x.length - y.length);
    return { logos: ks.slice(0, lim) };
  }
  if (name === 'list_options') return { styles: STYLES, animations: ['none', 'pulse', 'blink', 'bounce'], sizes: ['small', 'medium', 'large'], fonts: ['Inter', 'Serif', 'Mono', 'System'], liveSources: SOURCES, statusBadgeTypes: Object.keys(PDEF), logoCount: Object.keys(ICONS).length };
  throw new Error('unknown tool');
}

const SUPPORTED = ['2025-06-18', '2025-03-26', '2024-11-05'];
async function handle(m) {
  const id = m.id, ok = (result) => ({ jsonrpc: '2.0', id, result }), err = (code, message) => ({ jsonrpc: '2.0', id, error: { code, message } });
  try {
    if (m.method === 'initialize') return ok({ protocolVersion: SUPPORTED.includes(m.params && m.params.protocolVersion) ? m.params.protocolVersion : SUPPORTED[1], capabilities: { tools: {} }, serverInfo: { name: 'patch-badges', version: '1.0.0' }, instructions: 'Patch makes clean README badges. Use create_badge for fixed or live badges, create_status_badge for Discord presence, convert_badge to switch from Shields.io and similar, and put the returned markdown into the README.' });
    if (m.method === 'ping') return ok({});
    if (m.method === 'tools/list') return ok({ tools: TOOLS });
    if (m.method === 'tools/call') {
      try { const out = await callTool(m.params && m.params.name, m.params && m.params.arguments); return ok({ content: [{ type: 'text', text: typeof out.svg === 'string' ? out.svg : JSON.stringify(out, null, 2) }] }); }
      catch (e) { return ok({ content: [{ type: 'text', text: String(e.message || e) }], isError: true }); }
    }
    return err(-32601, 'Method not found');
  } catch (e) { return err(-32603, 'Internal error'); }
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept, Mcp-Session-Id, Mcp-Protocol-Version, Authorization');
  res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
  if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }
  if (req.method !== 'POST') { res.statusCode = 405; res.setHeader('Allow', 'POST'); res.setHeader('Content-Type', 'application/json'); return res.end(JSON.stringify({ error: 'Use POST. This is the Patch MCP endpoint.' })); }
  let body = req.body; if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = null; } }
  if (!body) { res.statusCode = 400; res.setHeader('Content-Type', 'application/json'); return res.end(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } })); }
  const batch = Array.isArray(body), msgs = batch ? body : [body];
  const out = (await Promise.all(msgs.filter((m) => m && m.method && m.id !== undefined && m.id !== null).map(handle)));
  if (!out.length) { res.statusCode = 202; return res.end(); }
  res.statusCode = 200; res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(batch ? out : out[0]));
};
