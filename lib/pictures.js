// Hurni sending pictures of herself (owner 2026-12-20: "it should be
// able to send pictures"). Free Pollinations image route, no key needed.
// HARD SCOPE: fully-clothed adult woman only — stylish/glamorous outfits
// are fine, nudity / explicit / lingerie close-ups are never generated,
// whatever the user asks. The prompt is built server-side from a fixed
// character description + safe outfit/place keywords, never raw user text.

const LOOK = 'beautiful 25 year old Pakistani woman, long dark wavy hair, expressive brown eyes, natural glamorous makeup, confident playful smile, photorealistic smartphone selfie, soft natural light, high detail';

const OUTFITS = [
  [/saree|sari/i, 'elegant red saree with gold border, traditional jewellery'],
  [/shalwar|kameez|kurti|desi|traditional/i, 'embroidered shalwar kameez, dupatta over one shoulder'],
  [/lehenga|bridal|dulhan|shaadi|shadi/i, 'festive embroidered lehenga choli, mehndi on hands'],
  [/dress|gown|party/i, 'elegant black evening dress'],
  [/jeans|casual|hoodie|t-?shirt/i, 'casual jeans and a fitted top, sneakers'],
  [/office|formal|blazer/i, 'smart formal blazer outfit, office look'],
  [/gym|workout|sport/i, 'modest sporty gym outfit, ponytail'],
  [/winter|coat|sardi/i, 'cozy winter coat and scarf, holding a coffee cup'],
  [/rain|baarish|barish/i, 'holding an umbrella in light rain, wet street lights behind her'],
  [/beach|samandar|sea/i, 'flowy summer dress at the beach at sunset'],
  [/night|raat|moon/i, 'elegant outfit under city night lights'],
  [/cafe|coffee|chai/i, 'cute outfit sitting in a cozy cafe with a cup of chai'],
  [/mirror/i, 'stylish outfit, mirror selfie in a bedroom'],
  [/car|drive|gaari/i, 'stylish outfit, selfie sitting in a car'],
  [/rooftop|chat|terrace/i, 'flowy outfit on a rooftop at golden hour'],
  [/garden|park|phool/i, 'floral dress in a garden full of flowers'],
];
const DEFAULT_OUTFIT = 'stylish fitted outfit, looking at the camera, teasing expression';

const EXPLICIT_ASK = /(nangi|nanga|nude|naked|bina kapd|kapde utaar|kapray utaar|topless|boobs dikha|choot dikha|phuddi dikha|bra panty|lingerie|underwear|bikini|sexy pic|hot pic|gandi pic|dirty pic|explicit)/i;
const PIC_ASK = /(pic|photo|tasveer|selfie|image).{0,24}(bhejo|bhej|send|dikhao|dikha|share)|(bhejo|bhej|send|dikhao).{0,24}(pic|photo|tasveer|selfie|image)|apni (pic|photo|selfie)|tumhari (pic|photo|selfie)|send (me )?(a |your )?(pic|photo|selfie|picture)|show me (your|a) (pic|photo|face)/i;

function picRequest(message) {
  const t = String(message || '');
  if (!PIC_ASK.test(t)) return null;
  return { explicit: EXPLICIT_ASK.test(t) };
}

function buildPrompt(message) {
  const t = String(message || '');
  const hits = OUTFITS.filter(([re]) => re.test(t)).map(([, v]) => v);
  const outfit = hits.length ? hits.slice(0, 2).join(', ') : DEFAULT_OUTFIT;
  return `${LOOK}, wearing ${outfit}, fully clothed, tasteful, looking into the camera`;
}

// Returns {style, image(url), prompt} or null. The URL is a live
// Pollinations generation link; clients render it as an <img>/attachment.
function makePicture(message) {
  const req = picRequest(message);
  if (!req || req.explicit) return null;
  const prompt = buildPrompt(message);
  const seed = Math.floor(Math.random() * 1e9);
  const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=768&height=1024&seed=${seed}&model=flux&nologo=true`;
  return { style: 'selfie', image: url, prompt };
}

module.exports = { picRequest, buildPrompt, makePicture };

// Primary route: his own Gemini key (already in Vercel env) with the
// Gemini image model — returns a data URL. Fallback: Pollinations URL
// (free but rate-limited per network, 1 image/45s).
async function generateSelfie(message) {
  const req = picRequest(message);
  if (!req || req.explicit) return null;
  const prompt = buildPrompt(message);
  if (process.env.GEMINI_API_KEY) {
    try {
      const model = process.env.GEMINI_IMAGE_MODEL || 'gemini-2.5-flash-image';
      const ctl = new AbortController();
      const t = setTimeout(() => ctl.abort(), 50000);
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseModalities: ['IMAGE'] } }),
        signal: ctl.signal,
      }).finally(() => clearTimeout(t));
      const d = await r.json().catch(() => null);
      const part = (d?.candidates?.[0]?.content?.parts || []).find((x) => x.inlineData?.data);
      if (r.ok && part) {
        return { style: 'selfie', image: `data:${part.inlineData.mimeType || 'image/png'};base64,${part.inlineData.data}`, prompt, provider: 'gemini-image' };
      }
      var geminiError = r.status + ': ' + String(d?.error?.message || 'no image part').slice(0, 200);
    } catch (e) { var geminiError = e.name + ': ' + e.message; }
  }
  const fb = makePicture(message);
  if (fb && typeof geminiError !== 'undefined') fb.gemini_error = geminiError;
  return fb;
}
module.exports.generateSelfie = generateSelfie;
