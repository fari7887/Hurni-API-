async function fetchJson(url,ms=6000){const c=new AbortController();const t=setTimeout(()=>c.abort(),ms);try{const r=await fetch(url,{signal:c.signal,headers:{'user-agent':'anime-world-api/3.0'}});if(!r.ok)throw new Error(String(r.status));return await r.json()}finally{clearTimeout(t)}}
async function fetchText(url,ms=6000){const c=new AbortController();const t=setTimeout(()=>c.abort(),ms);try{const r=await fetch(url,{signal:c.signal,headers:{'user-agent':'anime-world-api/3.0'}});if(!r.ok)throw new Error(String(r.status));return await r.text()}finally{clearTimeout(t)}}
const CODES={0:'clear sky',1:'mostly clear',2:'partly cloudy',3:'overcast',45:'fog',48:'fog',51:'light drizzle',53:'drizzle',55:'heavy drizzle',61:'light rain',63:'rain',65:'heavy rain',71:'light snow',73:'snow',75:'heavy snow',80:'rain showers',81:'rain showers',82:'violent rain showers',95:'thunderstorm',96:'thunderstorm with hail',99:'thunderstorm with hail'};
async function weather(city='Multan'){
  try{
    const g=await fetchJson(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`);
    const place=g.results?.[0];if(!place)return null;
    const w=await fetchJson(`https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&timezone=auto`);
    const c=w.current;
    return {city:place.name,country:place.country,temperature_c:c.temperature_2m,humidity:c.relative_humidity_2m,wind_kmh:c.wind_speed_10m,condition:CODES[c.weather_code]||'unknown',time:c.time};
  }catch{return null}
}
async function news(topic='world'){
  try{
    const q=topic&&topic!=='world'?`https://news.google.com/rss/search?q=${encodeURIComponent(topic)}&hl=en-PK&gl=PK&ceid=PK:en`:'https://feeds.bbci.co.uk/news/world/rss.xml';
    const xml=await fetchText(q);
    const titles=[...xml.matchAll(/<item>[\s\S]*?<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/g)].slice(0,5).map(m=>m[1].replace(/<[^>]+>/g,'').trim());
    return titles;
  }catch{return []}
}
async function search(query){
  try{
    const d=await fetchJson(`https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`);
    if(d.AbstractText)return{d: d.AbstractText,source:d.AbstractURL};
    const topics=(d.RelatedTopics||[]).flatMap(x=>x.Topics||[x]).filter(x=>x.Text).slice(0,3).map(x=>x.Text);
    if(topics.length)return{d:topics.join(' '),source:d.AbstractURL||''};
  }catch{}
  try{
    const w=await fetchJson(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(query.replace(/\s+/g,'_'))}`);
    if(w.extract)return{d:w.extract,source:w.content_urls?.desktop?.page||''};
  }catch{}
  return null;
}
async function liveContext(message='',input={}){
  const t=message.toLowerCase();const out={now:new Date().toISOString(),timezone:input.context?.timezone||'Asia/Karachi'};
  const cityMatch=message.match(/([A-Za-z]+)\s+(?:ka|ki)\s+(?:weather|mausam)/i)||message.match(/(?:weather|mausam)(?:\s+(?:in|of|ka|ki))?\s+([A-Za-z ]{2,30})/i);
  if(/weather|mausam|temperature|barish|rain/.test(t)){let city=(input.context?.city||cityMatch?.[1]||'Multan').replace(/\b(and|aur|latest|news|khabar)\b.*$/i,'').trim()||'Multan';out.weather=await weather(city)||await weather('Multan');}
  if(/news|khabar|headline|latest/.test(t))out.news=await news(message.replace(/news|khabar|headlines?|latest/gi,'').trim()||'world');
  if(/search|google|who is|what is|kaun hai|kya hai/.test(t)&&message.length>8)out.search=await search(message.replace(/search|google/gi,'').trim());
  return out;
}
module.exports={liveContext,weather,news,search};
