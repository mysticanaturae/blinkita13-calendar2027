const {authenticateRequest,handleCors,assertAppKey,httpError,listAccessibleProfiles,listArchivedOwnedProfiles,createOwnedProfile}=require("../../lib/multiverse-profiles");
module.exports=async function handler(req,res){
  if(handleCors(req,res,"GET, POST")) return;
  res.setHeader("Cache-Control","private, no-store, max-age=0, must-revalidate");
  res.setHeader("Pragma","no-cache");
  try{
    const {user}=await authenticateRequest(req);
    if(req.method==="GET") return res.status(200).json({profiles:await listAccessibleProfiles(user.id, req.query?.app_key || "my-blinkita")});
    if(req.method==="POST"){
      const body=typeof req.body==="string"?JSON.parse(req.body):(req.body||{});
      if(assertAppKey(body.app_key||"")!=="my-star-origin") throw httpError(403,"Ustvarjanje rojstnih profilov je mogoče samo v MY STAR ORIGIN.");
      const profile=await createOwnedProfile(user.id,body);
      return res.status(201).json({profile});
    }
    res.setHeader("Allow","GET, POST");return res.status(405).json({error:"Method not allowed."});
  }catch(error){
    console.error("BLINKITA profiles API failed:",error);
    return res.status(error.status||500).json({error:error.status?error.message:"Profilov trenutno ni mogoče naložiti."});
  }
};