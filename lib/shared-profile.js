const { getAuthenticatedUser } = require("./supabase");

function config(){
  const url=process.env.SUPABASE_URL;
  const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!url||!key)throw new Error("Supabase server environment is not configured");
  return{url:url.replace(/\/$/, ""),key};
}
async function rest(path){
  const{url,key}=config();
  const response=await fetch(url+"/rest/v1/"+path,{
    headers:{apikey:key,Authorization:"Bearer "+key,Accept:"application/json"}
  });
  const body=await response.json().catch(()=>null);
  if(!response.ok){
    const error=new Error("Shared profile database request failed.");
    error.status=response.status===401?401:500;
    throw error;
  }
  return body;
}
async function getSharedProfileForUser(userId){
  const rows=await rest("natal_profiles?select=id,profile_name,birth_date,birth_local_time,birth_place,latitude,longitude,time_zone,birth_utc_offset_minutes,birth_utc_offset_seconds,birth_utc_datetime,time_scale_metadata,natal_model_version,boundary_data_version,created_at,updated_at&user_id=eq."+encodeURIComponent(userId)+"&archived_at=is.null&order=created_at.asc");
  // Legacy callers may use a profile only when the choice is unambiguous.
  // Explicit per-app selection is handled by the multiverse profile API.
  return rows?.length===1?rows[0]:null;
}
async function getSharedProfile(accessToken){
  const user=await getAuthenticatedUser(accessToken);
  return{user,profile:await getSharedProfileForUser(user.id)};
}
module.exports={getSharedProfile,getSharedProfileForUser};
