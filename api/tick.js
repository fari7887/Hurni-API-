const {handleAction,auth,send,body}=require('../lib/engine');
module.exports=async(req,res)=>{if(req.method==='OPTIONS')return send(res,200,{ok:true});if(!auth(req))return send(res,401,{ok:false,error:'invalid api key'});try{const b=req.method==='POST'?await body(req):{};send(res,200,await handleAction({...b,action:'tick'}))}catch(e){send(res,500,{ok:false,error:e.message})}};
