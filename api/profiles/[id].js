const {authenticateRequest,handleCors,assertAppKey,getAccessibleProfile,httpError}=require("../../lib/multiverse-profiles");
module.exports=async function handler(req,res){
  if(handleCors(req,res,"GET")) return;
  res.setHeader("Cache-Control","private, no-store, max-age=0, must-revalidate");
  res.setHeader("Pragma","no-cache");
  try{
    const {user}=await authenticateRequest(req);
    if(req.method!=="GET"){res.setHeader("Allow","GET");return res.status(405).json({error:"Method not allowed."});}
    const id=String(req.query?.id||"").trim();
    if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) throw httpError(400,"ID profila ni veljaven.");
    const appKey=assertAppKey(req.query?.app_key||"my-blinkita");
    const result=await getAccessibleProfile(user.id,id,appKey,"view");
    return res.status(200).json({profile:result.profile,is_owner:result.is_owner,permission_level:result.permission_level});
  }catch(error){
    console.error("BLINKITA profile detail API failed:",error);
    return res.status(error.status||500).json({error:error.status?error.message:"Profila trenutno ni mogoče naložiti."});
  }
};