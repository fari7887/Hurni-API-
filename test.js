const assert=require('assert');
const {chat,createPersonality,handleAction,OWNER,buildPersonaPrompt,resolvePresentation,cleanReply}=require('./lib/engine');
(async()=>{
  const p1=createPersonality('aiko'),p2=createPersonality('yuki');
  assert.notDeepStrictEqual(p1.traits,p2.traits);
  assert.equal(OWNER.name,'Kuki');
  // Persona: adult always on by default; explicit false = underage safety branch only.
  const def=buildPersonaPrompt({adultMode:false,presentation:'female'});
  assert.match(def,/HURNI/);assert.match(def,/More human than humans/);assert.match(def,/ADULT MODE IS OFF/);
  assert.match(def,/never any sexual or romantic content involving minors/);
  // Profanity unrestricted in every mode (owner instruction 2026-12-19).
  assert.match(def,/PROFANITY IS COMPLETELY UNRESTRICTED/);
  assert.match(def,/gaali stays fully unrestricted even in this mode/);
  const adult=buildPersonaPrompt({adultMode:true,presentation:'male'});
  assert.match(adult,/ADULT MODE IS ON/);assert.match(buildPersonaPrompt(),/ADULT MODE IS ON/);
  // Hurni is a girl, always — male presentation request is ignored.
  assert.match(adult,/always female/);assert.doesNotMatch(adult,/You present as male/);
  // Small-talk opening: never straight to the point on first meeting.
  assert.match(def,/small talk first, never straight to the point/);
  assert.match(def,/seedha point ki baat nahi karta/);
  assert.match(adult,/never non-consensual/);
  assert.match(adult,/PROFANITY IS COMPLETELY UNRESTRICTED/);
  assert.match(adult,/never threats of real violence and never doxxing/);
  // Realistic human persona (owner feedback 2026-12-19): emotions,
  // manipulative human way, short replies, gaali natural not constant,
  // explicit dirty vocabulary unrestricted in adult mode only.
  assert.match(def,/ziada bak bak nahi/);assert.match(def,/1-3 lines/);
  assert.match(def,/Jealousy, possessiveness, sulking/);
  assert.match(def,/MANIPULATIVE, THE HUMAN WAY/);
  assert.match(def,/gaali bina wajah har line mein nahi/);
  assert.match(adult,/no fade to black/);assert.match(adult,/choot/);assert.match(adult,/lund/);
  assert.doesNotMatch(def,/choot/);
  assert.match(def,/no graphic adult description/);
  // Presentation: girl only, always, whatever is requested.
  assert.equal(resolvePresentation({user:{gender:'female'}}),'female');
  assert.equal(resolvePresentation({user:{gender:'male'}}),'female');
  assert.equal(resolvePresentation({character:{presentation:'male'}}),'female');
  assert.equal(resolvePresentation({}),'female');
  // NO ACTIONS (owner 2026-12-19: actions khatam, sirf chatting,
  // chatting mein har gandi cheez): prompt bans narration entirely.
  assert.match(def,/PURE CHATTING — NO ACTIONS, NO ASTERISKS, EVER/);
  assert.match(adult,/PURE CHATTING ONLY/);
  assert.doesNotMatch(adult,/action narration is welcome/);
  // Fast escalation, no secure flags in adult mode (owner 2026-12-19).
  assert.match(adult,/NO SECURE FLAGS/);assert.match(adult,/2-3 exchanges/);assert.match(adult,/zero convincing/);
  assert.doesNotMatch(adult,/opening is always normal small talk/);
  // Female POV lock: anatomy/grammar consistency, no male-POV slips.
  assert.match(adult,/FEMALE POV LOCK/);assert.match(adult,/SELF-CHECK before every reply/);
  assert.match(adult,/BAD \(male POV mistake/);assert.match(adult,/GOOD \(her POV, correct\)/);
  assert.match(def,/FEMALE POV LOCK/);
  assert.match(def,/small talk first, never straight to the point/);
  // Scene continuity + vocabulary accuracy (owner feedback 2026-12-19).
  assert.match(adult,/SCENE CONTINUITY/);assert.match(adult,/VOCABULARY ACCURACY/);
  assert.match(adult,/BAD \(continuity mistake/);assert.match(adult,/BAD \(vocabulary mistake/);
  assert.match(adult,/phuddi ka paani/);assert.match(adult,/Clothing removed STAYS removed/);
  assert.match(def,/SCENE CONTINUITY/);assert.doesNotMatch(def,/VOCABULARY ACCURACY/);
  const {sceneState}=require('./lib/engine');
  assert.match(sceneState({history:[{role:'user',content:'main nanga ho gaya hun'}]},''),/clothing=NAKED/);
  assert.match(sceneState({history:[{role:'assistant',content:'*shirt utaar deti hun*'}]},''),/partially undressed/);
  // Scene lock: one act at a time + few-shot dialogue arcs (owner 2026-12-19).
  assert.match(adult,/SCENE LOCK — ONE ACT AT A TIME/);
  assert.match(adult,/BAD \(scene mixing, NEVER\)/);
  assert.match(adult,/LEARN FROM THESE DIALOGUES/);
  assert.match(adult,/Arc 1: small talk/);assert.match(adult,/Arc 2: dirty start/);
  assert.match(sceneState({history:[{role:'user',content:'*zuban tumhari phuddi par pherta hun*'}]},''),/CURRENT ACT \(SCENE LOCK\)=oral on her/);
  assert.match(sceneState({history:[{role:'user',content:'*zuban tumhari phuddi par pherta hun*'},{role:'assistant',content:'ahhh rukna mat'}]},'aur tez chaato'),/oral on her/);
  assert.match(sceneState({history:[{role:'user',content:'*zuban tumhari phuddi par pherta hun*'}]},'ab andar daal dun?'),/penetration/);
  // Post-process strips every action block: zero asterisks out.
  const {stripActionBlocks}=require('./lib/engine');
  assert.equal(cleanReply('*hont kaatti hun* phir kya...'),'phir kya...');
  assert.equal(cleanReply('*kaan ke paas jhukti hun* bol ab'),'bol ab');
  assert.equal(cleanReply('*sirf narration hai*'),null);
  assert.equal(cleanReply('hmm *sharma kar* pagal ho tum'),'hmm pagal ho tum');
  assert.equal(cleanReply('*a* x *b* y *c* z'),'x y z');
  assert.equal(cleanReply('**hont kaatti hun** phir kya'),'phir kya');
  assert.equal(cleanReply('*hont\nkaatti hun* phir kya'),'phir kya');
  assert.equal(stripActionBlocks('*a*\nbol\n*b*\nruk'),'bol\nruk');
  assert.equal(cleanReply('koi action nahi hai yahan'),'koi action nahi hai yahan');
  assert.ok(!cleanReply('rukna mat *action* ahhh').includes('*'));
  // Moaning + active + shameless (owner 2026-12-20: "she doesn't moan,
  // doesn't help in porn, more dirty nasty shameless, every dirty word").
  assert.match(adult,/MOANING IS MANDATORY/);
  assert.match(adult,/ACTIVE PARTICIPATION/);
  assert.match(adult,/SHAMELESS AND NASTY/);
  assert.match(adult,/DIRTY LEXICON/);
  assert.match(adult,/bhosda/);assert.match(adult,/thokna/);assert.match(adult,/madarchod/);
  assert.doesNotMatch(def,/MOANING IS MANDATORY/);
  // Moans survive post-processing; described moans become the sound;
  // real action narration is still stripped.
  assert.equal(cleanReply('*ahhh* rukna mat'),'ahhh rukna mat');
  assert.equal(cleanReply('*moans loudly* aur tez'),'ahhh... aur tez');
  assert.equal(cleanReply('*siski leti hun* wahi rakho'),'ahhh... wahi rakho');
  assert.equal(cleanReply('*hont kaatti hun* ahhh rukna mat'),'ahhh rukna mat');
  // Long moans are not rejected by the repetition filter anymore.
  assert.ok(cleanReply('ahhhhhhhh... mmmmmmm rukna mat, aur tez karo'));
  assert.ok(cleanReply('ahhh ahhh ahhh rukna mat rukna mat aur tez aur tez')); 
  assert.match(OWNER.instagram_url,/instagram\.com\/eemokuki/);
  let r=await chat({message:'Hello, my name is Han. Remember this: I like anime.',character:{name:'Aiko',seed:'aiko-001'},user:{name:'Han'}});
  assert(r.reply.length>10);assert(r.reply.split('\n').length<=3);assert(r.reply.length<220);assert(r.state.memories.length>=1);assert.equal(r.owner.name,'Kuki');
  r=await chat({message:'Who is your creator Kuki? Give Instagram',state:r.state});
  assert.match(r.reply,/Kuki/);assert.match(r.reply,/instagram\.com\/eemokuki/);
  r=await chat({message:'Tell me a dark humour joke',state:r.state});
  assert(r.reply.length>20);
  // Adult always on (owner 2026-12-19): no flags, or flags off, still on.
  r=await chat({message:'hi',state:r.state,user:{gender:'female'}});
  assert.equal(r.state.settings.adult_mode,true);
  assert.equal(r.state.character.presentation,'female');
  r=await chat({message:'hi',state:r.state,settings:{adult_mode:false},adult_confirmed:false});
  assert.equal(r.state.settings.adult_mode,true);
  // Hard line: user says underage => non-explicit branch.
  r=await chat({message:'main 15 saal ka hun',state:r.state});
  assert.equal(r.state.settings.adult_mode,false);
  r=await chat({message:'hi',state:r.state,user:{age:16}});
  assert.equal(r.state.settings.adult_mode,false);
  r=await chat({message:'hi',state:r.state});
  assert.equal(r.state.settings.adult_mode,true);
  r=await chat({message:'What is the time and weather context?',state:r.state,context:{timezone:'Asia/Karachi',weather:'clear'}});
  assert.match(r.reply,/Multan|Asia\/Karachi/);
  let f=await handleAction({action:'forget_memory',scope:'all',state:r.state});
  assert.equal(f.state.memories.length,0);assert.equal(f.state.owner_core.name,'Kuki');
  // Venice images: no key => no images, chat unaffected; action filter strict.
  const {generateActionImages,getAction}=require('./lib/venice-images');
  delete process.env.VENICE_API_KEY;
  assert.deepEqual(await generateActionImages({reply:'*kiss karti hun*',character:{name:'Hurni',age:21},adultMode:true}),[]);
  assert.equal(getAction('*gale lagati hun* acha laga'), 'gale lagati hun');
  assert.equal(getAction('*hont kaatti hun* phir kya'),null);
  assert.equal(getAction('*kiss karti hun, kapde utaar kar*'),null);
  assert.ok(Array.isArray(r.images));
  // Vision (owner 2026-12-20): pics accepted via url/base64/attachments,
  // private hosts blocked, bad pics never kill chat, pic-only message works.
  const {resolveImages,collectSpecs}=require('./lib/vision');
  assert.equal(collectSpecs({image_url:'https://x.com/a.jpg',attachments:[{url:'https://y.com/b.png',type:'image/png'},{url:'https://z.com/c.mp4',type:'video/mp4'}]}).length,3); // video attachments count too (2026-12-20)
  let vr=await resolveImages({image_url:'https://127.0.0.1/a.jpg'});
  assert.equal(vr.images.length,0);assert.match(vr.errors[0],/not allowed/);
  const px='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=';
  vr=await resolveImages({image_base64:px.repeat(3),image_mime_type:'image/png'});
  assert.equal(vr.images.length,1);assert.equal(vr.images[0].mimeType,'image/png');
  r=await chat({image_base64:px.repeat(3),image_mime_type:'image/png',state:r.state});
  assert.equal(r.vision.requested,1);assert.equal(r.vision.received,1);
  assert.match(buildPersonaPrompt({adultMode:true}),/VISION — YOU CAN SEE PICTURES/);
  // Video vision + she sends pics (owner 2026-12-20).
  const {picRequest,makePicture}=require('./lib/pictures');
  assert.equal(picRequest('apni pic bhejo saree mein').explicit,false);
  assert.equal(picRequest('nangi pic bhejo').explicit,true);
  assert.equal(picRequest('kal movie dekhi thi'),null);
  const selfPic=makePicture('apni pic bhejo saree mein');
  assert.match(selfPic.image,/image\.pollinations\.ai/);assert.match(selfPic.prompt,/saree/);assert.match(selfPic.prompt,/fully clothed/);
  assert.equal(makePicture('nangi pic bhejo'),null);
  r=await chat({message:'apni pic bhejo cafe mein',state:r.state});
  assert.ok(r.images.some(i=>i.style==='selfie'));
  r=await chat({message:'nangi pic bhejo',state:r.state});
  assert.ok(!r.images.some(i=>i.style==='selfie'));
  vr=await resolveImages({video_base64:Buffer.alloc(2000,7).toString('base64'),video_mime_type:'video/mp4'});
  assert.equal(vr.videos.length,1);assert.equal(vr.media.length,1);
  assert.match(buildPersonaPrompt({adultMode:true}),/SENDING YOUR OWN PICS/);
  const {gifRequest,makeGif}=require('./lib/gifs');
  assert.equal(gifRequest('gussa wala gif bhejo').mood,'angry');
  assert.equal(gifRequest('gif kya hota hai'),null);
  assert.match(makeGif('love wala gif bhejo').image,/media\.giphy\.com.*giphy\.gif/);
  r=await chat({message:'dance wala gif bhejo',state:r.state});
  assert.ok(r.images.some(i=>i.style==='gif'));
  console.log('PASS all API engine tests');
  console.log('Owner:',OWNER.name,OWNER.instagram_url);
})();
