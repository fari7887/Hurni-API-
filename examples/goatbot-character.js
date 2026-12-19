// GoatBot V2 command. Put this file in scripts/cmds/ and set API_URL + API_KEY.
// The command name can be changed; API understands the action values, not the name.
const API_URL = process.env.CHARACTER_API_URL || "https://YOUR-API.vercel.app";
const API_KEY = process.env.CHARACTER_API_KEY || "PUT_YOUR_API_KEY_HERE";

async function callApi(path, payload) {
  const res = await fetch(`${API_URL}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": API_KEY },
    body: JSON.stringify(payload)
  });
  const data = await res.json();
  if (!res.ok || data.ok === false) throw new Error(data.error || `API error ${res.status}`);
  return data;
}

function context(event, usersData, threadsData) {
  return {
    sender_id: event.senderID,
    thread_id: event.threadID,
    session_id: `${event.threadID}:${event.senderID}`,
    user: { id: event.senderID, name: usersData?.getName?.(event.senderID) },
    group: { id: event.threadID, is_group: Boolean(event.isGroup) },
    context: { timezone: "Asia/Karachi", platform: "messenger-goatbot-v2", message_type: event.type },
    // Hurni adult mode is always on server-side; no flag needed.
    settings: { dark_humour: true, humour_level: 85 }
  };
}

module.exports = {
  config: {
    name: "aiko",
    aliases: ["ai", "character"],
    version: "2.0",
    author: "Kuki",
    countDown: 2,
    role: 0,
    shortDescription: "Open-world anime character",
    category: "ai",
    guide: "{pn} [message] | {pn} forget me/all/group/last"
  },
  onStart: async function ({ event, args, message, usersData, threadsData }) {
    const text = args.join(" ").trim();
    const base = context(event, usersData, threadsData);
    try {
      if (/^forget\b/i.test(text)) {
        const scope = (text.split(/\s+/)[1] || "me").toLowerCase();
        const data = await callApi("/api/action", { ...base, action: "forget_memory", scope });
        return message.reply(data.message);
      }
      if (!text) return message.reply("Bolo na, main sun rahi hoon.");
      const data = await callApi("/api/chat", { ...base, message: text });
      return message.reply(data.reply);
    } catch (e) {
      return message.reply("API thodi si naraz hai, dobara try karo.");
    }
  },
  onReply: async function ({ event, message, usersData, threadsData }) {
    const data = await callApi("/api/chat", { ...context(event, usersData, threadsData), message: event.body || "" });
    return message.reply(data.reply);
  },
  onReaction: async function ({ event, message, usersData, threadsData }) {
    const data = await callApi("/api/action", { ...context(event, usersData, threadsData), action: "group_event", event: { type: "reaction", sender_id: event.senderID } });
    return message.reply(data.reply);
  },
  onEvent: async function ({ event, message, usersData, threadsData }) {
    const type = event.logMessageType === "log:subscribe" ? "join" : event.logMessageType === "log:unsubscribe" ? "leave" : "event";
    const data = await callApi("/api/action", { ...context(event, usersData, threadsData), action: "group_event", event: { type, sender_id: event.senderID } });
    if (type !== "event") return message.send(data.reply);
  },
  onChat: async function ({ event, message, usersData, threadsData }) {
    const body = event.body || "";
    if (!/aiko/i.test(body)) return;
    const data = await callApi("/api/chat", { ...context(event, usersData, threadsData), message: body });
    return message.reply(data.reply);
  }
};
