// Hurni sending reaction GIFs (owner 2026-12-20: "Also gifs").
// Curated Giphy media URLs (verified live 2026-12-20, image/gif),
// picked by the mood he asks for. Seeing GIFs he sends is handled in
// lib/vision.js (image/gif + animated_image attachments).

const GIFS = {
  wink: ['MdLFOyVZtoUPm', '1o26n3HnTA5eituFUA'],
  love: ['B3iqmAcs96LekkN7gZ', 'ofUJBqWum5tLO'],
  kiss: ['ofUJBqWum5tLO', 'B3iqmAcs96LekkN7gZ'],
  angry: ['YOBz9FC6G5k5jStfyj', 'Rf5kNg0wwny6txUEjr', 'xUO4t2gkWBxDi'],
  dance: ['6k6iDdi5NN8ZO', 'LML5ldpTKLPelFtBfY'],
  happy: ['DeBBINXN86r8Q', '6k6iDdi5NN8ZO'],
  cute: ['DeBBINXN86r8Q', 'MdLFOyVZtoUPm'],
};
const MOODS = [
  [/gussa|angry|naraz|pout|mad/i, 'angry'],
  [/kiss|chumma|mwah|muah/i, 'kiss'],
  [/love|pyaar|pyar|dil|heart/i, 'love'],
  [/dance|nach|naach/i, 'dance'],
  [/hansi|hans|laugh|happy|khush|smile/i, 'happy'],
  [/wink|aankh|ankh/i, 'wink'],
  [/cute|shy|sharma|blush/i, 'cute'],
];
const GIF_ASK = /\bgif\b/i;

function gifRequest(message) {
  const t = String(message || '');
  if (!GIF_ASK.test(t)) return null;
  if (!/(bhejo|bhej|send|dikhao|dikha|share|wala|wali|do\b)/i.test(t)) return null;
  const mood = (MOODS.find(([re]) => re.test(t)) || [])[1] || 'cute';
  return { mood };
}

function makeGif(message) {
  const req = gifRequest(message);
  if (!req) return null;
  const ids = GIFS[req.mood] || GIFS.cute;
  const id = ids[Math.floor(Math.random() * ids.length)];
  return { style: 'gif', mood: req.mood, image: `https://media.giphy.com/media/${id}/giphy.gif` };
}

module.exports = { gifRequest, makeGif, GIFS };
