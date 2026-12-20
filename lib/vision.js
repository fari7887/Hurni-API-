// Vision input: user-sent pictures Hurni can SEE (owner 2026-12-20:
// "Hurni API should be able see pics").
// Accepted request fields (any mix, max 3 pictures):
//   image_url: "https://..."            image_urls: ["https://...", ...]
//   image_base64: "<base64>" (+ image_mime_type: "image/jpeg")
//   images: ["https://...", {url}, {base64, mime_type}, {data_url}]
//   attachments: [{url, type:"image/jpeg"}, ...]   (GoatBot style)
// Returns [{mimeType, data(base64)}] ready for Gemini inlineData parts.
// Hard limits: 6MB per picture, jpeg/png/webp/gif only, http(s) URLs
// only, private/localhost hosts blocked (SSRF guard).

const MAX_IMAGES = 3;
const MAX_BYTES = 6 * 1024 * 1024;
const MAX_VIDEO_BYTES = 15 * 1024 * 1024;
const ALLOWED = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
// Video (owner 2026-12-20: she should see videos too). Gemini inline
// video: short clips only, 15MB cap here (base64 inflates ~33%).
const ALLOWED_VIDEO = new Set(['video/mp4', 'video/webm', 'video/quicktime', 'video/mpeg', 'video/x-msvideo', 'video/3gpp']);

function isPrivateHost(hostname) {
  const h = String(hostname || '').toLowerCase();
  if (!h || h === 'localhost' || h.endsWith('.local') || h.endsWith('.internal')) return true;
  if (/^(127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(h)) return true;
  const m = h.match(/^172\.(\d+)\./);
  if (m && Number(m[1]) >= 16 && Number(m[1]) <= 31) return true;
  if (h === '::1' || h.startsWith('fe80:') || h.startsWith('fc') || h.startsWith('fd')) return true;
  return false;
}

function collectSpecs(input = {}) {
  const specs = [];
  const push = (s) => { if (s && specs.length < MAX_IMAGES) specs.push(s); };
  if (typeof input.image_url === 'string') push({ url: input.image_url });
  if (Array.isArray(input.image_urls)) input.image_urls.forEach((u) => push({ url: u }));
  if (typeof input.image_base64 === 'string') push({ base64: input.image_base64, mime_type: input.image_mime_type });
  if (typeof input.gif_url === 'string') push({ url: input.gif_url });
  if (typeof input.video_url === 'string') push({ url: input.video_url, kind: 'video' });
  if (Array.isArray(input.video_urls)) input.video_urls.forEach((u) => push({ url: u, kind: 'video' }));
  if (typeof input.video_base64 === 'string') push({ base64: input.video_base64, mime_type: input.video_mime_type || 'video/mp4', kind: 'video' });
  const lists = [input.images, input.attachments];
  for (const list of lists) {
    if (!Array.isArray(list)) continue;
    for (const item of list) {
      if (typeof item === 'string') push(item.startsWith('data:') ? { data_url: item } : { url: item });
      else if (item && typeof item === 'object') {
        const type = String(item.type || item.mime_type || '');
        if (type && !type.startsWith('image') && !type.startsWith('video') && type !== 'photo' && type !== 'animated_image') continue;
        push({ url: item.url || item.image_url || item.video_url, base64: item.base64 || item.data, mime_type: item.mime_type || item.mimeType || (type.startsWith('video') ? type : undefined), data_url: item.data_url, kind: type.startsWith('video') ? 'video' : undefined });
      }
    }
  }
  return specs.filter((s) => s.url || s.base64 || s.data_url).slice(0, MAX_IMAGES);
}

function fromBase64(base64, mimeType, kind) {
  let data = String(base64 || '').trim();
  const m = data.match(/^data:([^;]+);base64,(.*)$/s);
  if (m) { mimeType = mimeType || m[1]; data = m[2]; }
  data = data.replace(/\s+/g, '');
  const mime = String(mimeType || (kind === 'video' ? 'video/mp4' : 'image/jpeg')).toLowerCase().split(';')[0].trim();
  const isVideo = ALLOWED_VIDEO.has(mime);
  if (!ALLOWED.has(mime) && !isVideo) throw new Error(`unsupported media type: ${mime}`);
  if (!/^[A-Za-z0-9+/=]+$/.test(data) || data.length < 100) throw new Error('invalid media data');
  if (data.length * 0.75 > (isVideo ? MAX_VIDEO_BYTES : MAX_BYTES)) throw new Error(isVideo ? 'video too large (max 15MB, short clip bhejo)' : 'image too large (max 6MB)');
  return { mimeType: mime, data };
}

async function fetchImage(url, kind) {
  let current = String(url || '');
  for (let hop = 0; hop <= 3; hop++) {
    let u;
    try { u = new URL(current); } catch { throw new Error('invalid image url'); }
    if (!['http:', 'https:'].includes(u.protocol)) throw new Error('image url must be http(s)');
    if (isPrivateHost(u.hostname)) throw new Error('image url host not allowed');
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 12000);
    let r;
    try {
      r = await fetch(u, { redirect: 'manual', signal: ctl.signal, headers: { 'user-agent': 'Hurni-API/1.0' } });
    } finally { clearTimeout(t); }
    if ([301, 302, 303, 307, 308].includes(r.status)) {
      const loc = r.headers.get('location');
      if (!loc) throw new Error('image redirect without location');
      current = new URL(loc, u).href;
      continue;
    }
    if (!r.ok) throw new Error(`image fetch failed: ${r.status}`);
    let mime = String(r.headers.get('content-type') || '').toLowerCase().split(';')[0].trim();
    if (mime === 'application/octet-stream' && kind === 'video') mime = 'video/mp4';
    const isVideo = ALLOWED_VIDEO.has(mime);
    if (!ALLOWED.has(mime) && !isVideo) throw new Error(`url is not a supported image/video (${mime || 'unknown type'})`);
    const buf = Buffer.from(await r.arrayBuffer());
    if (!buf.length || buf.length > (isVideo ? MAX_VIDEO_BYTES : MAX_BYTES)) throw new Error(isVideo ? 'video too large (max 15MB, short clip bhejo)' : 'image too large (max 6MB)');
    return { mimeType: mime, data: buf.toString('base64') };
  }
  throw new Error('too many image redirects');
}

// Never throws: a bad picture must not kill the chat. Returns
// {images:[{mimeType,data}], errors:[string]}.
async function resolveImages(input = {}) {
  const specs = collectSpecs(input);
  const images = [];
  const videos = [];
  const errors = [];
  for (const s of specs) {
    try {
      let item;
      if (s.data_url) item = fromBase64(s.data_url, s.mime_type, s.kind);
      else if (s.base64) item = fromBase64(s.base64, s.mime_type, s.kind);
      else if (s.url) item = await fetchImage(s.url, s.kind);
      if (item) (ALLOWED_VIDEO.has(item.mimeType) ? videos : images).push(item);
    } catch (e) { errors.push(e.message); }
  }
  // media = everything Gemini should see this turn (pics + videos).
  return { images, videos, media: [...images, ...videos], errors, requested: specs.length };
}

module.exports = { resolveImages, collectSpecs, fromBase64, isPrivateHost, MAX_IMAGES };
