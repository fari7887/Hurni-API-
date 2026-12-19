const {OWNER,send}=require('../lib/engine');
module.exports=(req,res)=>send(res,200,{ok:true,owner:OWNER});
