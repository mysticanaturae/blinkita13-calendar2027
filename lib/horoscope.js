const { getAuthenticatedUser } = require("./supabase");
const constellationNames = ["Strelec","Kozorog","Vodnar","Ribi","Oven","Bik","Dvojčka","Rak","Lev","Devica","Tehtnica","Škorpijon","Kačenosec"];
function config(){const url=process.env.SUPABASE_URL;const key=process.env.SUPABASE_SERVICE_ROLE_KEY;if(!url||!key)throw new Error("Supabase server environment is not configured");return{url:url.replace(/\/$/,""),key};}
async function rest(path,options={}){const{url,key}=config();const response=await fetch(url+"/rest/v1/"+path,{...options,headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json",...(options.headers||{})}});const body=await response.json().catch(()=>null);if(!response.ok){const error=new Error("Horoscope database request failed: "+JSON.stringify(body).slice(0,300));error.status=response.status===401?401:500;throw error;}return body;}
function dateValue(value){const v=String(value||"");if(!/^\d{4}-\d{2}-\d{2}$/.test(v))throw Object.assign(new Error("Izberi veljaven datum."),{status:400});return v;}
function cleanConstellation(value){const v=String(value||"");if(!constellationNames.includes(v))throw Object.assign(new Error("Izberi eno od 13 ozvezdij BLINKITA 13."),{status:400});return v;}
async function access(userId){const now=new Date().toISOString();const [planet,younique]=await Promise.all([
rest("planetarium_memberships?select=status,current_period_end&user_id=eq."+encodeURIComponent(userId)+"&status=eq.active"),
rest("younique_memberships?select=plan,status,current_period_end&user_id=eq."+encodeURIComponent(userId)+"&status=eq.active")
]);let tier=planet.some(r=>!r.current_period_end||r.current_period_end>now)?"BASIC":"FREE";for(const row of younique){if(row.current_period_end&&row.current_period_end<=now)continue;const p=String(row.plan||"").toUpperCase();const rank={FREE:0,BASIC:1,ADVANCED:2,PREMIUM:3,VIP:4};if((rank[p]||0)>(rank[tier]||0))tier=p;}return{tier,isPremium:["PREMIUM","VIP"].includes(tier)};}
async function getState(userId,date){
 const monthStart=date.slice(0,8)+"01";const next=new Date(Date.UTC(Number(date.slice(0,4)),Number(date.slice(5,7)),1)).toISOString().slice(0,10);
 const [profiles,natalProfiles,reads,journals,current,recent,journeyRows]=await Promise.all([
  rest("blinkita_horoscope_profiles?select=user_id,natal_profile_id,birth_date,sun_constellation,moon_constellation,ascendant_constellation&user_id=eq."+encodeURIComponent(userId)+"&limit=1"),
  rest("natal_profiles?select=id,profile_name,birth_date,birth_local_time,birth_place,latitude,longitude,time_zone,birth_utc_offset_minutes,birth_utc_offset_seconds,birth_utc_datetime,time_scale_metadata,natal_model_version,boundary_data_version,created_at,updated_at&user_id=eq."+encodeURIComponent(userId)+"&order=updated_at.desc&limit=50"),
  rest("planetarium_daily_lights?select=reading_date&user_id=eq."+encodeURIComponent(userId)+"&reading_date=gte."+monthStart+"&reading_date=lt."+next),
  rest("blinkita_horoscope_journal?select=reading_date&user_id=eq."+encodeURIComponent(userId)+"&reading_date=gte."+monthStart+"&reading_date=lt."+next),
  rest("blinkita_horoscope_journal?select=reading_date,entry_text,horoscope_snapshot,tzolkin_snapshot,personal_energy&user_id=eq."+encodeURIComponent(userId)+"&reading_date=eq."+date+"&limit=1"),
  rest("blinkita_horoscope_journal?select=reading_date&user_id=eq."+encodeURIComponent(userId)+"&order=reading_date.desc&limit=12"),
  rest("blinkita_horoscope_journal?select=reading_date,horoscope_snapshot&user_id=eq."+encodeURIComponent(userId)+"&order=reading_date.desc&limit=1000")
 ]);
 const saved=profiles?.[0]||null;
 const natalRows=natalProfiles||[];
 const natal=natalRows[0]||null;
 const savedMatchesActive=!!(saved&&natal&&saved.natal_profile_id===natal.id);
 const profile=natal
  ?(savedMatchesActive?saved:{user_id:userId,natal_profile_id:natal.id,birth_date:natal.birth_date})
  :saved;
 if(profile&&natal){profile.natal_profile_id=natal.id;profile.birth_date=natal.birth_date;}
 const completed=new Set();let journeyClosure=null;
 for(const row of journeyRows||[]){
  const snapshot=row.horoscope_snapshot||{};const journey=snapshot.journey;
  if(journey?.id==="potovanje-zivosti-2026"&&journey.anchor_date==="2026-10-10"&&Number(journey.total_days)===260){
   const actual=Math.floor((Date.parse(row.reading_date+"T00:00:00Z")-Date.UTC(2026,9,10))/86400000)+1;
   if(actual>=1&&actual<=260&&Number(journey.day)===actual)completed.add(row.reading_date);
  }
  if(!journeyClosure&&snapshot.journey_closure&&typeof snapshot.journey_closure.text==="string")journeyClosure=snapshot.journey_closure;
 }
 const completedDates=[...completed].sort();
 return{profile,natal_profile:natal,monthly_reads:new Set((reads||[]).map(r=>r.reading_date)).size,monthly_journals:(journals||[]).length,journal:current?.[0]||null,recent_journals:recent||[],journey_progress:{completed_days:completedDates.length,total_days:260,remaining_days:260-completedDates.length,completed_dates:completedDates,journey_closure:journeyClosure}};
}
async function load(accessToken,date){const user=await getAuthenticatedUser(accessToken);const tier=await access(user.id);const state=await getState(user.id,date);if(!tier.isPremium){state.journal=null;state.recent_journals=[];state.journey_progress=null;}return{user,tier,state};}
async function saveProfile(userId,input){
 const now=new Date().toISOString();
 const natalProfileId=input.natal_profile_id||null;
 if(natalProfileId){
  const selected=await rest("natal_profiles?id=eq."+encodeURIComponent(natalProfileId)+"&user_id=eq."+encodeURIComponent(userId),{method:"PATCH",headers:{Prefer:"return=representation"},body:JSON.stringify({updated_at:now})});
  if(!selected?.length)throw Object.assign(new Error("Izbrani rojstni profil ni več na voljo v tvojem zasebnem arhivu."),{status:404});
 }
 const values={user_id:userId,sun_constellation:cleanConstellation(input.sun_constellation),moon_constellation:cleanConstellation(input.moon_constellation),ascendant_constellation:cleanConstellation(input.ascendant_constellation),birth_date:input.birth_date?dateValue(input.birth_date):null,natal_profile_id:natalProfileId,updated_at:now};
 await rest("blinkita_horoscope_profiles?on_conflict=user_id",{method:"POST",headers:{Prefer:"resolution=merge-duplicates,return=representation"},body:JSON.stringify(values)});
 return values;
}
async function saveJournal(userId,input){const date=dateValue(input.reading_date);const text=String(input.entry_text||"");if(text.length>12000)throw Object.assign(new Error("Zapis je predolg (največ 12.000 znakov)."),{status:400});const existing=await rest("blinkita_horoscope_journal?select=horoscope_snapshot&user_id=eq."+encodeURIComponent(userId)+"&reading_date=eq."+date+"&limit=1");const prior=existing?.[0]?.horoscope_snapshot||{};const incoming=input.horoscope_snapshot&&typeof input.horoscope_snapshot==="object"?input.horoscope_snapshot:{};const snapshot={...prior,...incoming,...(prior.journey_closure?{journey_closure:prior.journey_closure}:{})};const values={user_id:userId,reading_date:date,entry_text:text,horoscope_snapshot:snapshot,tzolkin_snapshot:input.tzolkin_snapshot&&typeof input.tzolkin_snapshot==="object"?input.tzolkin_snapshot:null,personal_energy:input.personal_energy&&typeof input.personal_energy==="object"?input.personal_energy:null,updated_at:new Date().toISOString()};await rest("blinkita_horoscope_journal?on_conflict=user_id,reading_date",{method:"POST",headers:{Prefer:"resolution=merge-duplicates,return=minimal"},body:JSON.stringify(values)});}
async function saveJourneyClosure(userId,input){const text=String(input.text||"").trim();if(!text)throw Object.assign(new Error("Zaključni zapis ne more biti prazen."),{status:400});if(text.length>12000)throw Object.assign(new Error("Zaključni zapis je predolg (največ 12.000 znakov)."),{status:400});const rows=await rest("blinkita_horoscope_journal?select=reading_date,entry_text,horoscope_snapshot,tzolkin_snapshot,personal_energy&user_id=eq."+encodeURIComponent(userId)+"&order=reading_date.desc&limit=1");const latest=rows?.[0];if(!latest)throw Object.assign(new Error("Najprej shrani vsaj en dnevni zapis. Nato boš lahko dodala zaključni zapis v svoj osebni arhiv."),{status:400});const closure={text,updated_at:new Date().toISOString()};const values={user_id:userId,reading_date:latest.reading_date,entry_text:latest.entry_text||"",horoscope_snapshot:{...(latest.horoscope_snapshot||{}),journey_closure:closure},tzolkin_snapshot:latest.tzolkin_snapshot||null,personal_energy:latest.personal_energy||null,updated_at:new Date().toISOString()};await rest("blinkita_horoscope_journal?on_conflict=user_id,reading_date",{method:"POST",headers:{Prefer:"resolution=merge-duplicates,return=minimal"},body:JSON.stringify(values)});return closure;}
module.exports={load,saveProfile,saveJournal,saveJourneyClosure,getState,access,dateValue};