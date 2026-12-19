// Venice AI image generation for qualifying *action* narration in chat replies.
//
// Scope (Han-approved plan): NON-EXPLICIT romantic images only — fully
// clothed consenting adults, no nudity, no depicted sex acts, Venice
// safe_mode always on. Only fires in adult mode (adult_mode +
// adult_confirmed, enforced by the caller in engine.js) when the reply's
// *action* is a romantic gesture (kiss/hug/cuddle/embrace/holding hands…).
// Explicit, coercive or minor-related narration is rejected outright.
//
// VENICE_API_KEY comes from the environment only — never hardcode it.
// Without the key this module is a no-op and chat works exactly as before.
// Image failures never break chat: callers get [] or per-variant errors.

const API_URL = 'https://api.venice.ai/api/v1/image/generate';
const TIMEOUT_MS = 25000;

// Only non-explicit, consensual romantic actions (English + Roman Urdu,
// since Hurni often narrates actions in Roman Urdu).
const ALLOWED = /\b(kiss|kisses|kissing|hug|hugs|hugging|cuddle|cuddles|cuddling|embrace|embraces|embracing|holds hands|holding hands|forehead kiss|leans closer|leans close|gale lag\w*|baanhon mein|haath pakad\w*|haath thaam\w*|seene se lag\w*)\b/i;

// Reject explicit, coercive, or otherwise unsafe narration.
const BLOCKED = /\b(nude|naked|undress|undressed|sex|sexual|penetrat\w*|rape|force|forced|unconscious|underage|minor|choot|lund|bhosda|phudi|nanga|nangi|kapde utaar\w*|zabardasti)\b/i;

function getAction(reply) {
  if (typeof reply !== 'string') return null;
  const match = reply.match(/\*([^*]{3,240})\*/);
  if (!match) return null;
  // Single line, no quotes — the action goes into an image prompt.
  const action = match[1].replace(/["'`\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!ALLOWED.test(action) || BLOCKED.test(action)) return null;
  return action;
}

async function generateOne(prompt, style) {
  const key = process.env.VENICE_API_KEY;
  if (!key) throw new Error('VENICE_API_KEY is not configured');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let response;
  try {
    response = await fetch(API_URL, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: process.env.VENICE_IMAGE_MODEL || 'z-image-turbo',
        prompt,
        width: 1024,
        height: 1024,
        style_preset: style,
        format: 'webp',
        safe_mode: true,
        variants: 1,
        return_binary: false
      })
    });
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    const error = await response.text().catch(() => '');
    throw new Error(`Venice image error ${response.status}: ${error.slice(0, 300)}`);
  }
  if (response.headers.get('x-venice-is-content-violation') === 'true') {
    throw new Error('Venice rejected the image prompt');
  }

  const data = await response.json();
  const image = data.images?.[0];
  if (!image) throw new Error('Venice returned no image');
  return `data:image/webp;base64,${image}`;
}

// Returns [] when images should not be generated (not adult mode, no key,
// no qualifying action, underage character/user). Otherwise returns
// [{style, image, error}] for photorealistic + anime variants.
async function generateActionImages({ reply, character, user, adultMode } = {}) {
  if (!adultMode) return [];
  if (!process.env.VENICE_API_KEY) return [];
  if (!character || Number(character.age) < 18) return [];
  if (user && user.age !== undefined && Number(user.age) < 18) return [];

  const action = getAction(reply);
  if (!action) return [];

  const appearance = String(character.appearance || '').replace(/["'`\r\n]+/g, ' ').slice(0, 400);
  const basePrompt = [
    'Create a tasteful, non-explicit romantic scene.',
    'Both people are consenting adults, at least 18 years old.',
    'Both are fully clothed. No nudity and no sexual activity.',
    `Character: ${String(character.name || 'adult character').slice(0, 80)}.`,
    appearance ? `Character appearance: ${appearance}.` : '',
    `Scene action: ${action}.`,
    'Natural body language, expressive faces, cinematic composition.',
    'Keep the character appearance consistent with the description.'
  ].filter(Boolean).join(' ');

  const results = await Promise.allSettled([
    generateOne(`${basePrompt} Photorealistic live-action photography.`, 'Cinematic'),
    generateOne(`${basePrompt} High-quality anime illustration.`, 'Anime')
  ]);

  return results.map((result, index) => ({
    style: index === 0 ? 'photorealistic' : 'anime',
    image: result.status === 'fulfilled' ? result.value : null,
    error: result.status === 'rejected' ? result.reason.message : null
  }));
}

module.exports = { generateActionImages, getAction };
