const { getAuthenticatedUser } = require("./supabase");

const APP_KEYS = new Set(["my-star-origin","earth-stars","horoscope","planetarium","my-consciousness","my-blinkita","calendar-2027"]);
const ALLOWED_ORIGINS = new Set(["https://koledar2027.blinkita.si","https://www.blinkita.si","https://blinkita.si","https://multiverse.blinkita.com"]);
function handleCors(req,res,methods) {
  const origin=String(req.headers.origin||"");
  if(ALLOWED_ORIGINS.has(origin)) {
    res.setHeader("Access-Control-Allow-Origin",origin);
    res.setHeader("Vary","Origin");
    res.setHeader("Access-Control-Allow-Methods",methods+", OPTIONS");
    res.setHeader("Access-Control-Allow-Headers","Authorization, Accept, Content-Type");
    res.setHeader("Access-Control-Max-Age","86400");
  }
  if(req.method==="OPTIONS") {
    if(!ALLOWED_ORIGINS.has(origin)) { res.status(403).end(); return true; }
    res.status(204).end(); return true;
  }
  return false;
}
function httpError(status, message) { return Object.assign(new Error(message), { status }); }
function assertAppKey(value) {
  const key = String(value || "").trim();
  if (!APP_KEYS.has(key)) throw httpError(400, "Neveljavna aplikacija BLINKITA.");
  return key;
}
function config() {
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Supabase server environment is not configured");
  return { url: url.replace(/\/$/, ""), key };
}
async function db(path, options = {}) {
  const { url, key } = config();
  const response = await fetch(url + "/rest/v1/" + path, {
    ...options,
    headers: { apikey:key, Authorization:"Bearer "+key, Accept:"application/json",
      ...(options.body ? {"Content-Type":"application/json"} : {}), ...(options.headers || {}) }
  });
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const detail = body && typeof body === "object"
      ? String(body.message || body.details || body.hint || "")
      : "";
    const error = new Error(detail || "Shared profile database request failed.");
    error.status = response.status === 400 ? 400 : response.status === 404 ? 404 : 500;
    throw error;
  }
  return body;
}
async function authenticateRequest(req) {
  const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "").trim();
  if (!token) throw httpError(401, "Za nadaljevanje se prijavi v BLINKITA račun.");
  return { user: await getAuthenticatedUser(token), token };
}
const PROFILE_FIELDS = "id,user_id,profile_name,profile_type,birth_date,birth_local_time,birth_place,latitude,longitude,time_zone,birth_utc_offset_minutes,birth_utc_offset_seconds,birth_utc_datetime,time_scale_metadata,natal_model_version,boundary_data_version,archived_at,created_at,updated_at";
async function getOwnedProfile(userId, profileId, includeArchived = false) {
  const q = new URLSearchParams({select:PROFILE_FIELDS,id:"eq."+profileId,user_id:"eq."+userId,limit:"1"});
  if (!includeArchived) q.set("archived_at","is.null");
  return (await db("natal_profiles?"+q))?.[0] || null;
}
async function getPermission(profileId, userId, appKey) {
  const q = new URLSearchParams({select:"permission_level,app_key,expires_at",profile_id:"eq."+profileId,
    granted_to_user_id:"eq."+userId,revoked_at:"is.null",or:"(app_key.eq.*,app_key.eq."+appKey+")",order:"created_at.desc"});
  const rows = await db("profile_permissions?"+q), now = Date.now(), rank = {view:1,use:2,edit:3};
  return (rows||[]).filter(r=>!r.expires_at || Date.parse(r.expires_at)>now)
    .sort((a,b)=>(rank[b.permission_level]||0)-(rank[a.permission_level]||0))[0] || null;
}
function includesPermission(actual, required) {
  const rank={view:1,use:2,edit:3}; return (rank[actual]||0)>=(rank[required]||99);
}
async function getAccessibleProfile(userId, profileId, appKey, required="view") {
  const owned=await getOwnedProfile(userId,profileId);
  if(owned) return {profile:owned,is_owner:true,permission_level:"owner"};
  const q=new URLSearchParams({select:PROFILE_FIELDS,id:"eq."+profileId,archived_at:"is.null",limit:"1"});
  const profile=(await db("natal_profiles?"+q))?.[0];
  if(!profile) throw httpError(404,"Profil ni na voljo.");
  const grant=await getPermission(profileId,userId,appKey);
  if(!grant || !includesPermission(grant.permission_level,required))
    throw httpError(403,"Za dostop do tega profila nimaš ustreznega dovoljenja.");
  return {profile,is_owner:false,permission_level:grant.permission_level};
}
async function listAccessibleProfiles(userId, appKey = "my-blinkita") {
  const key = assertAppKey(appKey);
  const q=new URLSearchParams({select:PROFILE_FIELDS,user_id:"eq."+userId,archived_at:"is.null",order:"created_at.asc"});
  const owned=await db("natal_profiles?"+q);
  const gq=new URLSearchParams({select:"profile_id,permission_level,app_key,expires_at",granted_to_user_id:"eq."+userId,revoked_at:"is.null"});
  const grants=(await db("profile_permissions?"+gq)||[]).filter(g=>(!g.expires_at||Date.parse(g.expires_at)>Date.now())&&(g.app_key==="*"||g.app_key===key));
  const ownedIds=new Set((owned||[]).map(p=>p.id)), shared=[];
  for(const id of [...new Set(grants.map(g=>g.profile_id).filter(id=>!ownedIds.has(id)))]) {
    const pq=new URLSearchParams({select:PROFILE_FIELDS,id:"eq."+id,archived_at:"is.null",limit:"1"});
    const p=(await db("natal_profiles?"+pq))?.[0]; if(!p) continue;
    const matching=grants.filter(g=>g.profile_id===id), rank={view:1,use:2,edit:3};
    matching.sort((a,b)=>(rank[b.permission_level]||0)-(rank[a.permission_level]||0));
    shared.push({...p,is_owner:false,permission_level:matching[0]?.permission_level||"view",
      permission_apps:[...new Set(matching.map(g=>g.app_key))]});
  }
  return [...(owned||[]).map(p=>({...p,is_owner:true,permission_level:"owner",permission_apps:["*"]})),...shared];
}
async function membershipTier(userId) {
  // Planetarium is a separate product membership. It must never grant
  // global MULTIVERSE profile entitlements.
  const now=new Date().toISOString();
  const younique=await db("younique_memberships?select=plan,status,current_period_end&user_id=eq."+userId+"&status=eq.active");
  const rank={FREE:0,BASIC:1,ADVANCED:2,PREMIUM:3,VIP:4};
  let tier="FREE";
  for(const row of younique||[]) {
    if(row.current_period_end&&row.current_period_end<=now) continue;
    const p=String(row.plan||"").toUpperCase();
    if((rank[p]??0)>rank[tier]) tier=p;
  }
  return tier;
}
async function createOwnedProfile(userId,input) {
  const name=String(input.profile_name||"").trim(), type=String(input.profile_type||"self").trim();
  const date=String(input.birth_date||"").trim(), time=String(input.birth_local_time||"").trim(), place=String(input.birth_place||"").trim();
  if(!name||name.length>70) throw httpError(400,"Vnesi ime profila (največ 70 znakov).");
  if(!["self","family","partner","client","other"].includes(type)) throw httpError(400,"Neveljavna vrsta profila.");
  const dateParts=date.split("-").map(Number);
  const validDate=/^\d{4}-\d{2}-\d{2}$/.test(date)&&dateParts.length===3&&new Date(Date.UTC(dateParts[0],dateParts[1]-1,dateParts[2])).toISOString().slice(0,10)===date;
  if(!validDate) throw httpError(400,"Vnesi veljaven datum rojstva.");
  if(!/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(time)) throw httpError(400,"Vnesi veljaven lokalni čas rojstva.");
  if(!place||place.length>200) throw httpError(400,"Vnesi kraj rojstva (največ 200 znakov).");
  const countQ=new URLSearchParams({select:"id",user_id:"eq."+userId,archived_at:"is.null"});
  const existing=await db("natal_profiles?"+countQ), total=(existing||[]).length;
  const tier=await membershipTier(userId), extra={FREE:0,BASIC:0,ADVANCED:5,PREMIUM:20,VIP:Infinity}[tier]??0;
  if(total>=1+extra) throw httpError(403,"Doseženo je število profilov, vključeno v tvoje članstvo.");
  if(type==="self"&&total>0) throw httpError(409,"Osebni profil že obstaja. Dodatni profil označi z ustrezno vrsto.");
  const values={user_id:userId,profile_name:name,profile_type:type,birth_date:date,birth_local_time:time,birth_place:place,
    latitude:input.latitude==null||input.latitude===""?null:Number(input.latitude),
    longitude:input.longitude==null||input.longitude===""?null:Number(input.longitude),
    time_zone:input.time_zone?String(input.time_zone).trim():null,
    birth_utc_offset_minutes:input.birth_utc_offset_minutes==null?null:Number(input.birth_utc_offset_minutes),
    birth_utc_offset_seconds:input.birth_utc_offset_seconds==null?null:Number(input.birth_utc_offset_seconds),
    birth_utc_datetime:input.birth_utc_datetime||null,
    natal_model_version:input.natal_model_version||null,
    boundary_data_version:input.boundary_data_version||null,
    time_scale_metadata:input.time_scale_metadata??null};
  if(values.latitude===null||!Number.isFinite(values.latitude)||values.latitude< -90||values.latitude>90) throw httpError(400,"Izberi rojstni kraj z veljavno zemljepisno širino.");
  if(values.longitude===null||!Number.isFinite(values.longitude)||values.longitude< -180||values.longitude>180) throw httpError(400,"Izberi rojstni kraj z veljavno zemljepisno dolžino.");
  if(!values.time_zone||values.time_zone.length>100) throw httpError(400,"Izberi veljaven časovni pas rojstnega kraja.");
  try {
    const rows=await db("rpc/create_natal_profile_from_star_origin",{method:"POST",
      body:JSON.stringify({p_actor_user_id:userId,p_payload:{...values,profile_type:type}})});
    return Array.isArray(rows)?rows[0]:rows;
  } catch(error) {
    if(String(error.message||"").includes("INVALID_PROFILE_CREATE")) throw httpError(400,"Rojstni podatki niso veljavni.");
    throw error;
  }
}
async function writePermissionAudit(profileId, actorUserId, targetUserId, appKey, action, previousValues, newValues) {
  await db("profile_permission_audit", {
    method: "POST",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify({
      profile_id: profileId, actor_user_id: actorUserId, target_user_id: targetUserId,
      app_key: appKey || null, action,
      previous_values: previousValues || null, new_values: newValues || null
    })
  });
}
async function manageProfilePermission(ownerUserId, profileId, input) {
  const profile = await getOwnedProfile(ownerUserId, profileId, true);
  if (!profile) throw httpError(404, "Profila ne najdem ali nisi njegov lastnik.");
  if (profile.archived_at) throw httpError(409, "Dovoljenj za arhiviran profil ni mogoče spreminjati.");
  const targetUserId = String(input.granted_to_user_id || "").trim();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(targetUserId))
    throw httpError(400, "ID prejemnika ni veljaven.");
  if (targetUserId === ownerUserId) throw httpError(400, "Lastniku profila ni treba podeljevati dovoljenja samemu sebi.");
  const appKey = input.app_key === "*" ? "*" : assertAppKey(input.app_key);
  const permissionLevel = String(input.permission_level || "").trim();
  if (!["view", "use", "edit"].includes(permissionLevel)) throw httpError(400, "Izberi dovoljenje view, use ali edit.");
  let expiresAt = null;
  if (input.expires_at) {
    const parsed = Date.parse(input.expires_at);
    if (!Number.isFinite(parsed) || parsed <= Date.now()) throw httpError(400, "Datum poteka mora biti v prihodnosti.");
    expiresAt = new Date(parsed).toISOString();
  }
  try {
    return await db("rpc/grant_profile_permission", {
      method: "POST",
      body: JSON.stringify({
        p_owner_user_id: ownerUserId,
        p_profile_id: profileId,
        p_target_user_id: targetUserId,
        p_app_key: appKey,
        p_permission_level: permissionLevel,
        p_expires_at: expiresAt
      })
    });
  } catch (error) {
    const message = String(error.message || "");
    if (message.includes("PROFILE_NOT_OWNED")) throw httpError(404, "Profila ne najdem ali nisi njegov lastnik.");
    if (message.includes("PROFILE_ARCHIVED")) throw httpError(409, "Dovoljenj za arhiviran profil ni mogoče spreminjati.");
    if (message.includes("INVALID_PERMISSION_RECIPIENT")) throw httpError(400, "Prejemnik dovoljenja ni veljaven.");
    if (message.includes("INVALID_APP_KEY")) throw httpError(400, "Neveljavna aplikacija BLINKITA.");
    if (message.includes("INVALID_PERMISSION_LEVEL")) throw httpError(400, "Izberi dovoljenje view, use ali edit.");
    if (message.includes("INVALID_PERMISSION_EXPIRY")) throw httpError(400, "Datum poteka mora biti v prihodnosti.");
    throw error;
  }
}
async function revokeProfilePermission(ownerUserId, profileId, permissionId) {
  try {
    return await db("rpc/revoke_profile_permission", {
      method: "POST",
      body: JSON.stringify({
        p_owner_user_id: ownerUserId,
        p_profile_id: profileId,
        p_permission_id: permissionId
      })
    });
  } catch (error) {
    const message = String(error.message || "");
    if (message.includes("PROFILE_NOT_OWNED")) throw httpError(404, "Profila ne najdem ali nisi njegov lastnik.");
    if (message.includes("PERMISSION_NOT_FOUND")) throw httpError(404, "Dovoljenja ne najdem.");
    throw error;
  }
}
async function listProfilePermissions(ownerUserId, profileId) {
  const profile = await getOwnedProfile(ownerUserId, profileId, true);
  if (!profile) throw httpError(404, "Profila ne najdem ali nisi njegov lastnik.");
  const query = new URLSearchParams({
    select: "id,granted_to_user_id,app_key,permission_level,expires_at,revoked_at,created_at",
    profile_id: "eq." + profileId,
    order: "created_at.desc"
  });
  return await db("profile_permissions?" + query) || [];
}
async function getActiveProfileForApp(userId, appKey) {
  const key=assertAppKey(appKey);
  const q=new URLSearchParams({select:"profile_id",user_id:"eq."+userId,app_key:"eq."+key,limit:"1"});
  const active=(await db("user_active_profiles?"+q))?.[0];
  if(active?.profile_id) {
    try {
      const result=await getAccessibleProfile(userId,active.profile_id,key,"use");
      return result.profile;
    } catch (error) {
      // A previously selected profile may have been archived or its grant
      // revoked/expired. Do not let a stale selection block the whole app.
      if (![403,404].includes(error.status)) throw error;
    }
  }
  const profiles=await listAccessibleProfiles(userId,key);
  const eligible=profiles.filter(p=>!p.archived_at&&(p.is_owner||includesPermission(p.permission_level,"use")));
  const self=eligible.filter(p=>p.is_owner&&p.profile_type==="self");
  if(self.length===1) return self[0];
  if(eligible.length===1) return eligible[0];
  return null;
}
async function setActiveProfile(userId,appKey,profileId) {
  const key=assertAppKey(appKey), result=await getAccessibleProfile(userId,profileId,key,"use");
  const rows=await db("user_active_profiles?on_conflict=user_id,app_key",{method:"POST",
    headers:{Prefer:"resolution=merge-duplicates,return=representation"},
    body:JSON.stringify({user_id:userId,app_key:key,profile_id:profileId,selected_at:new Date().toISOString()})});
  return rows?.[0]||{app_key:key,profile_id:result.profile.id};
}
async function updateBirthProfileFromStarOrigin(actorUserId,profileId,payload) {
  const name=String(payload.profile_name||'').trim(),date=String(payload.birth_date||'').trim();
  const time=String(payload.birth_local_time||'').trim(),place=String(payload.birth_place||'').trim();
  if(!name||name.length>70||!/^\\d{4}-\\d{2}-\\d{2}$/.test(date)||
    !/^([01]\\d|2[0-3]):[0-5]\\d(:[0-5]\\d)?$/.test(time)||!place||place.length>200)
    throw httpError(400,'Rojstni podatki niso veljavni.');
  const lat=payload.latitude==null||payload.latitude===''?null:Number(payload.latitude);
  const lon=payload.longitude==null||payload.longitude===''?null:Number(payload.longitude);
  if(lat!==null&&(!Number.isFinite(lat)||lat < -90||lat > 90)) throw httpError(400,'Zemljepisna širina ni veljavna.');
  if(lat===null||!Number.isFinite(lat)||lat < -90||lat > 90) throw httpError(400,'Izberi rojstni kraj z veljavno zemljepisno širino.');
  if(lon===null||!Number.isFinite(lon)||lon < -180||lon > 180) throw httpError(400,'Izberi rojstni kraj z veljavno zemljepisno dolžino.');
  const zone=payload.time_zone?String(payload.time_zone).trim():'';
  if(!zone||zone.length>100) throw httpError(400,'Izberi veljaven časovni pas rojstnega kraja.');
  const safe={profile_name:name,birth_date:date,birth_local_time:time,birth_place:place,latitude:lat,longitude:lon,
    time_zone:zone,birth_utc_offset_minutes:payload.birth_utc_offset_minutes??null,
    birth_utc_offset_seconds:payload.birth_utc_offset_seconds??null,birth_utc_datetime:payload.birth_utc_datetime||null,
    natal_model_version:payload.natal_model_version||null,boundary_data_version:payload.boundary_data_version||null,
    time_scale_metadata:payload.time_scale_metadata??null};
  try {
    const rows=await db('rpc/update_natal_profile_from_star_origin',{method:'POST',body:JSON.stringify({p_actor_user_id:actorUserId,p_profile_id:profileId,p_payload:safe})});
    return Array.isArray(rows)?rows[0]:rows;
  } catch(error) {
    const message=String(error.message||'');
    if(message.includes('PROFILE_NOT_FOUND')) throw httpError(404,'Profil ni na voljo.');
    if(message.includes('PROFILE_EDIT_NOT_ALLOWED')) throw httpError(403,'Za urejanje tega rojstnega profila nimaš dovoljenja.');
    if(message.includes('INVALID_PROFILE_UPDATE')) throw httpError(400,'Rojstni podatki niso veljavni.');
    throw error;
  }
}
async function listArchivedOwnedProfiles(userId) {
  const q=new URLSearchParams({select:PROFILE_FIELDS,user_id:"eq."+userId,archived_at:"not.is.null",order:"archived_at.desc"});
  return (await db("natal_profiles?"+q))||[];
}
async function restoreBirthProfileFromStarOrigin(actorUserId,profileId) {
  const archived=await db("natal_profiles?"+new URLSearchParams({select:"id,profile_type",id:"eq."+profileId,user_id:"eq."+actorUserId,archived_at:"not.is.null",limit:"1"}));
  if(!archived?.[0])throw httpError(404,"Profila ni mogoče obnoviti: ni arhiviran ali nisi njegov lastnik.");
  const active=await db("natal_profiles?"+new URLSearchParams({select:"id",user_id:"eq."+actorUserId,archived_at:"is.null"}));
  const tier=await membershipTier(actorUserId),extra={FREE:0,BASIC:0,ADVANCED:5,PREMIUM:20,VIP:Infinity}[tier]??0;
  if((active||[]).length>=1+extra)throw httpError(403,"Trenutno članstvo ne omogoča toliko aktivnih profilov. Profil ostane varno arhiviran.");
  if(archived[0].profile_type==="self"&&(active||[]).some(p=>p.id!==profileId))throw httpError(409,"Osebni profil že obstaja. Najprej arhiviraj drugi osebni profil.");
  try {
    const rows=await db("rpc/restore_natal_profile_from_star_origin",{method:"POST",body:JSON.stringify({p_actor_user_id:actorUserId,p_profile_id:profileId})});
    return Array.isArray(rows)?rows[0]:rows;
  } catch(error) {
    if(String(error.message||"").includes("PROFILE_NOT_OWNED_OR_NOT_ARCHIVED")) throw httpError(404,"Profila ni mogoče obnoviti: ni arhiviran ali nisi njegov lastnik.");
    throw error;
  }
}
async function archiveBirthProfileFromStarOrigin(actorUserId,profileId) {
  try {
    const rows=await db('rpc/archive_natal_profile_from_star_origin',{method:'POST',body:JSON.stringify({p_actor_user_id:actorUserId,p_profile_id:profileId})});
    return Array.isArray(rows)?rows[0]:rows;
  } catch(error) {
    if(String(error.message||'').includes('PROFILE_NOT_OWNED_OR_ARCHIVED')) throw httpError(404,'Profila ni mogoče arhivirati: profil ne obstaja, je že arhiviran ali nisi njegov lastnik.');
    throw error;
  }
}
module.exports={APP_KEYS,assertAppKey,httpError,db,authenticateRequest,handleCors,listAccessibleProfiles,
  getAccessibleProfile,createOwnedProfile,getActiveProfileForApp,setActiveProfile,
  manageProfilePermission,revokeProfilePermission,listProfilePermissions,updateBirthProfileFromStarOrigin,archiveBirthProfileFromStarOrigin,listArchivedOwnedProfiles,restoreBirthProfileFromStarOrigin};
