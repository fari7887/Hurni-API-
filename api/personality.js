const {createPersonality,auth,send}=require('../lib/engine');
module.exports=(req,res)=>{if(req.method==='OPTIONS')return send(res,200,{ok:true});if(!auth(req))return send(res,401,{ok:false,error:'invalid api key'});const url=new URL(req.url,'http://x');send(res,200,{ok:true,personality:createPersonality(url.searchParams.get('seed')||'default')})};
