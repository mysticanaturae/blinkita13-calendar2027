const {getAuthenticatedUser}=require("../../lib/supabase");
const {load,saveProfile,saveJournal,saveJourneyClosure,getState,access,dateValue}=require("../../lib/horoscope");
const {recordGalacticDailyActivity}=require("../../lib/galactic-butterfly");
module.exports=async function handler(req,res){
 const token=String(req.headers.authorization||"").replace(/^Bearer\s+/i,"");
 const date=String(req.query?.date||new Date().toISOString().slice(0,10));
 try{
  const cycleStart=req.query?.cycle_start?dateValue(req.query.cycle_start):null;
  const cycleEnd=req.query?.cycle_end?dateValue(req.query.cycle_end):null;
  if((cycleStart&&!cycleEnd)||(!cycleStart&&cycleEnd)||(cycleStart&&Math.round((Date.parse(cycleEnd+"T00:00:00Z")-Date.parse(cycleStart+"T00:00:00Z"))/86400000)!==259))return res.status(400).json({error:"Obdobje koledarja mora obsegati natanko 260 dni."});
  if(req.method==="GET"){
   if(!token)return res.status(200).json({profile:null,tier:"GUEST",is_premium:false,monthly_reads:0,monthly_journals:0,journal:null,recent_journals:[],journal_dates:[]});
   const result=await load(token,dateValue(date),cycleStart,cycleEnd);
   return res.status(200).json({...result.state,tier:result.tier.tier,is_premium:result.tier.isPremium});
  }
  if(req.method==="POST"){
   if(!token)return res.status(401).json({error:"Za shranjevanje profila ali dnevnika se prijavi v BLINKITA račun."});
   const user=await getAuthenticatedUser(token);const body=typeof req.body==="string"?JSON.parse(req.body):(req.body||{});const action=String(body.action||"");
   if(action==="profile"){const profile=await saveProfile(user.id,body);return res.status(200).json({ok:true,profile});}
   if(action==="journal"){const tier=await access(user.id);if(!tier.isPremium)return res.status(403).json({error:"Shranjevanje osebnega dnevnika je vključeno v Premium dostop."});const date=String(body.reading_date||"");await saveJournal(user.id,body);try{await recordGalacticDailyActivity(token,{activity:"journal",activity_date:date});}catch(activityError){console.error("Galactic Butterfly journal marker failed:",activityError);}const state=await getState(user.id,date);return res.status(200).json({ok:true,monthly_journals:state.monthly_journals});}
   if(action==="journey_closure"){const tier=await access(user.id);if(!tier.isPremium)return res.status(403).json({error:"Zaključni pregled je vključen v Premium dostop."});const journey_closure=await saveJourneyClosure(user.id,body);return res.status(200).json({ok:true,journey_closure});}
   return res.status(400).json({error:"Neznana zahteva."});
  }
  res.setHeader("Allow","GET, POST");return res.status(405).json({error:"Method not allowed."});
 }catch(error){console.error("BLINKITA horoscope request failed:",error);return res.status(error.status||500).json({error:error.status?error.message:"BLINKITA HOROSKOP trenutno ni dosegljiv."});}
};