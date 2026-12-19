const {chat,auth,send,body}=require('../lib/engine');
module.exports=async(req,res)=>{if(req.method==='OPTIONS')return send(res,200,{ok:true});if(!auth(req))return send(res,401,{ok:false,error:'invalid api key'});if(req.method!=='POST')return send(res,405,{ok:false,error:'POST only'});try{send(res,200,await chat(await body(req)))}catch(e){send(res,e.status||500,{ok:false,error:e.message})}};
