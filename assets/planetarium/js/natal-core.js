import { iauConstellationForEcliptic } from "./natal-iau.js";
import { resolveAstronomicalTimeScales } from "./natal-timescales.js";

/**
 * BLINKITA 13 · natal calculation core
 * Extracted from the existing 13-zodiakov.html calculator.
 *
 * This version preserves the established BLINKITA 13 constellation order,
 * unequal ecliptic-longitude boundaries, planetary orbital-element model,
 * Ascendant calculation and Ascendant-based 13-house sequence.
 *
 * Accuracy note: the inherited planetary positions are an approximate
 * analytical ephemeris. Do not present this as a precision ephemeris until
 * its outputs have been benchmarked against an independent reference.
 *
 * The caller must resolve the historical IANA time zone and DST offset for
 * the birthplace and birth date, then pass utcOffsetHours explicitly.
 */
export const NATAL_MODEL_VERSION = "blinkita-13-natal-core-1.3.7";
export const BOUNDARY_DATA_VERSION = "blinkita-13-fixed-j2000-ecliptic-boundaries-1+iau-delporte-b1875-88-1";
const D=Math.PI/180,r=x=>x*D,norm=x=>((x%360)+360)%360;
const names=['Strelec','Kozorog','Vodnar','Ribi','Oven','Bik','Dvojčka','Rak','Lev','Devica','Tehtnica','Škorpijon','Ophiuchus'];
const bounds=[266.238,299.656,327.488,351.650,388.687,413.417,450.140,477.988,498.038,533.851,577.810,601.047,607.638,626.238];
/** Speeds below half the last displayed decimal are shown as zero. */
export const STATIONARY_MOTION_THRESHOLD_DEG_PER_DAY = 0.00005;
export function classifyDailyMotion(value) {
  if (!Number.isFinite(value)) return "unknown";
  if (Math.abs(value) < STATIONARY_MOTION_THRESHOLD_DEG_PER_DAY) return "stationary";
  return value < 0 ? "retrograde" : "direct";
}

const elements={
Mercury:[.38709843,0,.20563661,.00002123,7.00559432,-.00590158,252.25166724,149472.67486623,77.45771895,.15940013,48.33961819,-.12214182],Venus:[.72332102,-.00000026,.00676399,-.00005107,3.39777545,.00043494,181.97970850,58517.81560260,131.76755713,.05679648,76.67261496,-.27274174],Earth:[1.00000018,-.00000003,.01673163,-.00003661,-.00054346,-.01337178,100.46691572,35999.37306329,102.93005885,.31795260,-5.11260389,-.24123856],Mars:[1.52371243,.00000097,.09336511,.00009149,1.85181869,-.00724757,-4.56813164,19140.29934243,-23.91744784,.45223625,49.71320984,-.26852431],Jupiter:[5.20248019,-.00002864,.04853590,.00018026,1.29861416,-.00322699,34.33479152,3034.90371757,14.27495244,.18199196,100.29282654,.13024619,-.00012452,.06064060,-.35635438,38.35125],Saturn:[9.54149883,-.00003065,.05550825,-.00032044,2.49424102,.00451969,50.07571329,1222.11494724,92.86136063,.54179478,113.63998702,-.25015002,.00025899,-.13434469,.87320147,38.35125],Uranus:[19.18797948,-.00020455,.04685740,-.00001550,.77298127,-.00180155,314.20276625,428.49512595,172.43404441,.09266985,73.96250215,.05739699,.00058331,-.97731848,.17689245,7.67025],Neptune:[30.06952752,.00006447,.00895439,.00000818,1.77005520,.00022400,304.22289287,218.46515314,46.68158724,.01009938,131.78635853,-.00606302,-.00041348,.68346318,-.10162547,7.67025]};

export function eclipticDateToJ2000(longitudeDate, obliquityDate, centuriesFromJ2000) {
  // Convert mean ecliptic-of-date coordinates into the fixed J2000 mean ecliptic.
  // Apply the inverse IAU 1976 precession rotation in 3D, not a longitude-only shift.
  const lambda = r(longitudeDate);
  const xDate = Math.cos(lambda);
  const yDate = Math.sin(lambda) * Math.cos(obliquityDate);
  const zDate = Math.sin(lambda) * Math.sin(obliquityDate);
  const t = centuriesFromJ2000;
  const zeta = r((2306.2181*t + 0.30188*t*t + 0.017998*t*t*t) / 3600);
  const zPrecession = r((2306.2181*t + 1.09468*t*t + 0.018203*t*t*t) / 3600);
  const theta = r((2004.3109*t - 0.42665*t*t - 0.041833*t*t*t) / 3600);
  // Transpose of the J2000-to-date precession rotation.
  const x1 = Math.cos(zPrecession)*xDate + Math.sin(zPrecession)*yDate;
  const y1 = -Math.sin(zPrecession)*xDate + Math.cos(zPrecession)*yDate;
  const x2 = Math.cos(theta)*x1 + Math.sin(theta)*zDate;
  const z2 = -Math.sin(theta)*x1 + Math.cos(theta)*zDate;
  const xEqJ2000 = Math.cos(zeta)*x2 + Math.sin(zeta)*y1;
  const yEqJ2000 = -Math.sin(zeta)*x2 + Math.cos(zeta)*y1;
  const zEqJ2000 = z2;
  const epsJ2000 = r(84381.448/3600);
  const x = xEqJ2000;
  const y = yEqJ2000*Math.cos(epsJ2000) + zEqJ2000*Math.sin(epsJ2000);
  const zEcliptic = -yEqJ2000*Math.sin(epsJ2000) + zEqJ2000*Math.cos(epsJ2000);
  return {x,y,z:zEcliptic,longitude:norm(Math.atan2(y,x)/D),latitude:Math.atan2(zEcliptic,Math.hypot(x,y))/D};
}
function meanObliquityIau1976(T) {
  return r((84381.448 - 46.8150*T - 0.00059*T*T + 0.001813*T*T*T) / 3600);
}
function calc(date,time,latDeg,lonDeg,offset,dut1Seconds=null){let [yy,mm,dd]=date.split('-').map(Number),[hh,mi]=time.split(':').map(Number);let utc=new Date(Date.UTC(yy,mm-1,dd,hh,mi)-offset*3600000),timeScales=resolveAstronomicalTimeScales(utc,dut1Seconds),jd=timeScales.jdTdb,d=jd-2451543.5,T=(jd-2451545)/36525,Ttt=(timeScales.jdTt-2451545)/36525,jdUt1=timeScales.jdUt1,Tut1=(jdUt1-2451545)/36525;
function heliocentric(name){let q=elements[name],a=q[0]+q[1]*T,e=q[2]+q[3]*T,I=q[4]+q[5]*T,L=q[6]+q[7]*T,p=q[8]+q[9]*T,O=q[10]+q[11]*T,M=L-p;if(q.length>12)M+=q[12]*T*T+q[13]*Math.cos(r(q[15]*T))+q[14]*Math.sin(r(q[15]*T));M=norm(M);let E=r(M);for(let n=0;n<8;n++)E-=(E-e*Math.sin(E)-r(M))/(1-e*Math.cos(E));let xp=a*(Math.cos(E)-e),yp=a*Math.sqrt(1-e*e)*Math.sin(E),w=r(p-O),nn=r(O),ii=r(I);return[(Math.cos(w)*Math.cos(nn)-Math.sin(w)*Math.sin(nn)*Math.cos(ii))*xp+(-Math.sin(w)*Math.cos(nn)-Math.cos(w)*Math.sin(nn)*Math.cos(ii))*yp,(Math.cos(w)*Math.sin(nn)+Math.sin(w)*Math.cos(nn)*Math.cos(ii))*xp+(-Math.sin(w)*Math.sin(nn)+Math.cos(w)*Math.cos(nn)*Math.cos(ii))*yp,Math.sin(w)*Math.sin(ii)*xp+Math.cos(w)*Math.sin(ii)*yp]}
let earth=heliocentric('Earth'),out={},astronomical={},eclipticLatitudes={};
function setAstronomical(body,x,y,z){
  const eps=r(84381.448/3600),ye=y*Math.cos(eps)-z*Math.sin(eps),ze=y*Math.sin(eps)+z*Math.cos(eps);
  const ra=norm(Math.atan2(ye,x)/D),dec=Math.asin(Math.max(-1,Math.min(1,ze/Math.hypot(x,y,z))))/D;
  const longitude=norm(Math.atan2(y,x)/D),latitude=Math.atan2(z,Math.hypot(x,y))/D;
  astronomical[body]=iauConstellationForEcliptic(longitude,latitude);
  eclipticLatitudes[body]=latitude;
  return{ra,dec,longitude,latitude};
}
out['Sonce']=norm(Math.atan2(-earth[1],-earth[0])/D);setAstronomical('Sonce',-earth[0],-earth[1],-earth[2]);for(let [nm,key] of [['Merkur','Mercury'],['Venera','Venus'],['Mars','Mars'],['Jupiter','Jupiter'],['Saturn','Saturn'],['Uran','Uranus'],['Neptun','Neptune']]){let p=heliocentric(key);out[nm]=norm(Math.atan2(p[1]-earth[1],p[0]-earth[0])/D);setAstronomical(nm,p[0]-earth[0],p[1]-earth[1],p[2]-earth[2])}
let S=50.03+.033459652*d,P=238.95+.003968789*d,plon=238.9508+.00400703*d-19.799*Math.sin(r(P))+19.848*Math.cos(r(P))+.897*Math.sin(r(2*P))-4.956*Math.cos(r(2*P))+.610*Math.sin(r(3*P))+1.211*Math.cos(r(3*P))-.341*Math.sin(r(4*P))-.190*Math.cos(r(4*P))+.128*Math.sin(r(5*P))-.034*Math.cos(r(5*P))-.038*Math.sin(r(6*P))+.031*Math.cos(r(6*P))+.020*Math.sin(r(S-P))-.010*Math.cos(r(S-P)),plat=-3.9082-5.453*Math.sin(r(P))-14.975*Math.cos(r(P))+3.527*Math.sin(r(2*P))+1.673*Math.cos(r(2*P))-1.051*Math.sin(r(3*P))+.328*Math.cos(r(3*P))+.179*Math.sin(r(4*P))-.292*Math.cos(r(4*P))+.019*Math.sin(r(5*P))+.100*Math.cos(r(5*P))-.031*Math.sin(r(6*P))-.026*Math.cos(r(6*P))+.011*Math.cos(r(S-P)),pr=40.72+6.68*Math.sin(r(P))+6.90*Math.cos(r(P))-1.18*Math.sin(r(2*P))-.03*Math.cos(r(2*P))+.15*Math.sin(r(3*P))-.14*Math.cos(r(3*P)),px=pr*Math.cos(r(plon))*Math.cos(r(plat))-earth[0],py=pr*Math.sin(r(plon))*Math.cos(r(plat))-earth[1];out["Pluton"]=norm(Math.atan2(py,px)/D);setAstronomical("Pluton",px,py,pr*Math.sin(r(plat))-earth[2]);
// 2060 Chiron (JPL SBDB, orbit solution 171; solution date 2026-06-05):
// https://ssd.jpl.nasa.gov/sbdb.api?sstr=2060&full-prec=true
// Osculating elements at JD 2461200.5 TDB (J2000 ecliptic).
// Propagated here with a two-body Kepler model; planetary perturbations
// are not integrated, so this is a provisional position, not a Horizons ephemeris.
{const a=13.68426760850124,e=0.3797656311453571,inc=r(6.930574468846328),node=r(209.2961258613147),peri=r(339.2878326589729),M0=r(216.7198966018106),dt=jd-2461200.5,n=r(0.0194702593257484),M=M0+n*dt;let E=M;for(let k=0;k<12;k++)E-=(E-e*Math.sin(E)-M)/(1-e*Math.cos(E));const xv=a*(Math.cos(E)-e),yv=a*Math.sqrt(1-e*e)*Math.sin(E),w=peri;const x=(Math.cos(node)*Math.cos(w)-Math.sin(node)*Math.sin(w)*Math.cos(inc))*xv+(-Math.cos(node)*Math.sin(w)-Math.sin(node)*Math.cos(w)*Math.cos(inc))*yv;const y=(Math.sin(node)*Math.cos(w)+Math.cos(node)*Math.sin(w)*Math.cos(inc))*xv+(-Math.sin(node)*Math.sin(w)+Math.cos(node)*Math.cos(w)*Math.cos(inc))*yv;const z=Math.sin(w)*Math.sin(inc)*xv+Math.cos(w)*Math.sin(inc)*yv;const gx=x-earth[0],gy=y-earth[1],gz=z-earth[2];out["Kiron"]=norm(Math.atan2(gy,gx)/D);setAstronomical("Kiron",gx,gy,gz);}let N=125.1228-.0529538083*d,inc=5.1454,w=318.0634+.1643573223*d,a=60.2666,e=.0549,M=norm(115.3654+13.0649929509*d),E=r(M)+e*Math.sin(r(M))*(1+e*Math.cos(r(M)));for(let n=0;n<8;n++)E-=(E-e*Math.sin(E)-r(M))/(1-e*Math.cos(E));let xv=a*(Math.cos(E)-e),yv=a*Math.sqrt(1-e*e)*Math.sin(E),v=Math.atan2(yv,xv)/D,rr=Math.hypot(xv,yv),mx=rr*(Math.cos(r(N))*Math.cos(r(v+w))-Math.sin(r(N))*Math.sin(r(v+w))*Math.cos(r(inc))),my=rr*(Math.sin(r(N))*Math.cos(r(v+w))+Math.cos(r(N))*Math.sin(r(v+w))*Math.cos(r(inc))),mlon=norm(Math.atan2(my,mx)/D),Ms=norm(356.047+.9856002585*d),Ls=Ms+282.9404+.0000470935*d,Lm=M+w+N,elong=Lm-Ls,F=Lm-N;mlon+=-1.274*Math.sin(r(M-2*elong))+.658*Math.sin(r(2*elong))-.186*Math.sin(r(Ms))-.059*Math.sin(r(2*M-2*elong))-.057*Math.sin(r(M-2*elong+Ms))+.053*Math.sin(r(M+2*elong))+.046*Math.sin(r(2*elong-Ms))+.041*Math.sin(r(M-Ms))-.035*Math.sin(r(elong))-.031*Math.sin(r(M+Ms))-.015*Math.sin(r(2*F-2*elong))+.011*Math.sin(r(M-4*elong));out['Luna']=norm(mlon);const mlat=5.128*Math.sin(r(F))+.280*Math.sin(r(M+F))+.277*Math.sin(r(M-F))+.173*Math.sin(r(2*elong-F))+.055*Math.sin(r(2*elong+F-M))+.046*Math.sin(r(2*elong-F-M))+.033*Math.sin(r(2*elong+F))+.017*Math.sin(r(2*M+F))+.009*Math.sin(r(2*elong+M-F))+.008*Math.sin(r(2*M-F))+.007*Math.sin(r(2*elong-M-F));setAstronomical('Luna',Math.cos(r(mlon))*Math.cos(r(mlat)),Math.sin(r(mlon))*Math.cos(r(mlat)),Math.sin(r(mlat)));
let lat=r(latDeg),longitude=r(lonDeg),gmst=norm(280.46061837+360.98564736629*(jdUt1-2451545)+.000387933*Tut1*Tut1-Tut1*Tut1*Tut1/38710000),lst=r(norm(gmst+lonDeg)),eps=meanObliquityIau1976(Ttt);function horizon(lam){let ra=Math.atan2(Math.cos(eps)*Math.sin(lam),Math.cos(lam)),dec=Math.asin(Math.sin(eps)*Math.sin(lam)),H=((lst-ra+Math.PI*3)%(2*Math.PI))-Math.PI;return{alt:Math.sin(lat)*Math.sin(dec)+Math.cos(lat)*Math.cos(dec)*Math.cos(H),H}}let roots=[];
function addHorizonRoot(root){
  const longitude=norm(root/D);
  if(roots.some(item=>Math.abs(((item.lon-longitude+540)%360)-180)<1e-7))return;
  roots.push({lon:longitude,H:horizon(root).H});
}
const samples=720,step=2*Math.PI/samples,rootTolerance=1e-12;
let previousLambda=0,previousAltitude=horizon(0).alt;
if(Math.abs(previousAltitude)<rootTolerance)addHorizonRoot(0);
for(let k=1;k<=samples;k++){
  const lambda=step*k,altitude=horizon(lambda).alt;
  if(Math.abs(altitude)<rootTolerance){
    addHorizonRoot(lambda);
  }else if(previousAltitude*altitude<0){
    let lo=previousLambda,hi=lambda,loAltitude=previousAltitude;
    for(let j=0;j<48;j++){
      const mid=(lo+hi)/2,midAltitude=horizon(mid).alt;
      if(loAltitude*midAltitude<=0)hi=mid;
      else{lo=mid;loAltitude=midAltitude}
    }
    addHorizonRoot((lo+hi)/2);
  }
  previousLambda=lambda;
  previousAltitude=altitude;
}
let east=roots.find(x=>x.H<0);if(!east)throw Error('Za ta kraj in čas ascendentnega presečišča ni bilo mogoče določiti.');const ascJ2000=eclipticDateToJ2000(east.lon,eps,Ttt);
const mcDate=norm(Math.atan2(Math.sin(lst),Math.cos(lst)*Math.cos(eps))/D);
const mcJ2000=eclipticDateToJ2000(mcDate,eps,Ttt);
out['Ascendent']=ascJ2000.longitude;
out['Descendent']=norm(ascJ2000.longitude+180);
out['Sredina neba']=mcJ2000.longitude;
out['Dno neba']=norm(mcJ2000.longitude+180);
out['Severni lunin vozel']=norm(N);
out['Juzni lunin vozel']=norm(N+180);
setAstronomical('Ascendent',ascJ2000.x,ascJ2000.y,ascJ2000.z);
setAstronomical('Descendent',-ascJ2000.x,-ascJ2000.y,-ascJ2000.z);
setAstronomical('Sredina neba',mcJ2000.x,mcJ2000.y,mcJ2000.z);
setAstronomical('Dno neba',-mcJ2000.x,-mcJ2000.y,-mcJ2000.z);
setAstronomical('Severni lunin vozel',Math.cos(r(N)),Math.sin(r(N)),0);
setAstronomical('Juzni lunin vozel',Math.cos(r(N+180)),Math.sin(r(N+180)),0);
function constellation(value){const longitude=norm(value);for(let i=0;i<13;i++){const boundary=norm(bounds[i]),delta=((longitude-boundary+540)%360)-180;if(Math.abs(delta)<1e-9)return names[i]}for(let i=0;i<13;i++){let x=longitude;if(x<bounds[i])x+=360;if(x>=bounds[i]&&x<bounds[i+1])return names[i]}return ""}let widths=bounds.slice(0,13).map((x,i)=>bounds[i+1]-x),ascSign=constellation(out['Ascendent']),ascIndex=Math.max(0,names.indexOf(ascSign)),houses=Array.from({length:13},(_,i)=>{let originIndex=(ascIndex+i)%13;return{name:names[originIndex],originIndex,width:widths[originIndex],cuspLongitude:norm(bounds[originIndex]),planets:[]}});for(let [body,value]of Object.entries(out)){let sign=constellation(value),signIndex=names.indexOf(sign);if(signIndex<0)continue;let houseIndex=(signIndex-ascIndex+13)%13,start=bounds[signIndex],position=value;if(position<start)position+=360;houses[houseIndex].planets.push({body,value,within:position-start,sign,signIndex})}return{out,houses,utc,astronomical,eclipticLatitudes,timeScales}}

function validateDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || "")) throw new Error("Vnesi veljaven datum rojstva.");
  const [year, month, day] = value.split("-").map(Number);
  const check = new Date(Date.UTC(year, month - 1, day));
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) {
    throw new Error("Vnesi veljaven datum rojstva.");
  }
}
function validateTime(value) {
  if (!/^\d{2}:\d{2}$/.test(value || "")) throw new Error("Vnesi veljavno lokalno uro rojstva.");
  const [hour, minute] = value.split(":").map(Number);
  if (hour > 23 || minute > 59) throw new Error("Vnesi veljavno lokalno uro rojstva.");
}
export function calculateNatalChart({ date, time, latitude, longitude, utcOffsetHours, dut1Seconds = null }) {
  validateDate(date);
  validateTime(time);
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) throw new Error("Geografska širina ni veljavna.");
  if (Math.abs(latitude) === 90) throw new Error("Na geografskem polu lokalna dolžina in meridian nista enolično določena; Ascendenta in MC ni mogoče določiti brez izbrane referenčne smeri.");
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) throw new Error("Geografska dolžina ni veljavna.");
  if (!Number.isFinite(utcOffsetHours) || Math.abs(utcOffsetHours) > 14) throw new Error("UTC odmik ni veljaven.");
  if (dut1Seconds != null && (!Number.isFinite(dut1Seconds) || Math.abs(dut1Seconds) > 0.9)) throw new Error("DUT1 mora biti med −0,9 in +0,9 sekunde.");
  const result = calc(date, time, latitude, longitude, utcOffsetHours, dut1Seconds);
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  const localMidnight = new Date(Date.UTC(year, month - 1, day, hour, minute));
  const shifted = days => {
    const d = new Date(localMidnight.getTime() + days * 86400000);
    return { date: d.toISOString().slice(0, 10), time: d.toISOString().slice(11, 16) };
  };
  const beforeInput = shifted(-1), afterInput = shifted(1);
  const before = calc(beforeInput.date, beforeInput.time, latitude, longitude, utcOffsetHours, dut1Seconds).out;
  const after = calc(afterInput.date, afterInput.time, latitude, longitude, utcOffsetHours, dut1Seconds).out;
  const signedDelta = (a, b) => ((b - a + 540) % 360) - 180;
  return {
    modelVersion: NATAL_MODEL_VERSION,
    boundaryDataVersion: BOUNDARY_DATA_VERSION,
    date,
    localTime: time,
    latitude,
    longitude,
    utcOffsetHours,
    utc: result.utc.toISOString(),
    timeScales: result.timeScales,
    coordinateModel: {
      planetaryCenter: "Earth geocenter",
      planetaryPositionType: "geometric",
      planetaryReferenceFrame: "J2000 mean ecliptic and equinox",
      houseBoundaryReferenceFrame: "J2000 mean ecliptic and equinox",
      localAnglesReferenceFrame: "J2000 mean ecliptic and equinox",
      localAnglesPrecessionModel: "IAU 1976 mean precession evaluated in TT; nutation not applied",
      siderealTimeScale: "UT1; DUT1 supplied when available, otherwise historically estimated or assumed zero for modern UTC",
      planetaryTimeScale: "TDB approximation derived from TT",
      observerCoordinatesUsedFor: ["Ascendent", "Descendent", "Sredina neba", "Dno neba"],
      topocentricLunarParallaxApplied: false
    },
    positions: Object.entries(result.out).map(([body, eclipticLongitude]) => {
      const isAngle = ["Ascendent", "Descendent", "Sredina neba", "Dno neba"].includes(body);
      const dailyMotionDeg = isAngle ? null : signedDelta(before[body], after[body]) / 2;
      const astronomicalConstellation = result.astronomical?.[body] || iauConstellationForEcliptic(eclipticLongitude, 0);
      return {
        body,
        eclipticLongitude,
        eclipticLatitudeJ2000: result.eclipticLatitudes?.[body] ?? null,
        astronomicalConstellation,
        constellation: constellationForLongitude(eclipticLongitude),
        dailyMotionDeg,
        motionState: classifyDailyMotion(dailyMotionDeg),
        retrograde: classifyDailyMotion(dailyMotionDeg) === "retrograde"
      };
    }),
    houses: result.houses
  };
}
export function constellationForLongitude(value) {
  const longitude = norm(value);
  // Normalize floating-point representations of exact boundary longitudes
  // so a modulo operation cannot place an exact cusp in the previous region.
  for (let i = 0; i < 13; i++) {
    const boundary = norm(bounds[i]);
    const delta = ((longitude - boundary + 540) % 360) - 180;
    if (Math.abs(delta) < 1e-9) return names[i];
  }
  for (let i = 0; i < 13; i++) {
    let x = longitude;
    if (x < bounds[i]) x += 360;
    if (x >= bounds[i] && x < bounds[i + 1]) return names[i];
  }
  return "";
}


/**
 * Replace the provisional two-body Chiron longitude with a JPL Horizons
 * geocentric geometric vector longitude. Input longitude is in the fixed
 * J2000 ecliptic frame; the chart and BLINKITA 13 boundaries both use fixed J2000
 * ecliptic longitude.
 */
export function applyJplChironLongitude(chart, longitudeJ2000, source = "NASA/JPL Horizons", dailyMotionJ2000 = null, latitudeJ2000 = null) {
  if (!chart || !Array.isArray(chart.positions) || !Array.isArray(chart.houses)) {
    throw new Error("Natal chart structure is invalid.");
  }
  if (!Number.isFinite(longitudeJ2000) || longitudeJ2000 < 0 || longitudeJ2000 >= 360) {
    throw new Error("JPL Chiron longitude is invalid.");
  }
  const jd = Date.parse(chart.utc) / 86400000 + 2440587.5;
  if (!Number.isFinite(jd)) throw new Error("Natal UTC timestamp is invalid.");
  const d = jd - 2451543.5;
  const longitude = norm(longitudeJ2000);
  const sign = constellationForLongitude(longitude);
  const signIndex = names.indexOf(sign);
  if (signIndex < 0) throw new Error("Chiron constellation could not be resolved.");
  const position = chart.positions.find(item => item.body === "Kiron");
  if (!position) throw new Error("Chiron is missing from the natal chart.");
  position.eclipticLongitude = longitude;
  position.constellation = sign;
  position.astronomicalConstellation = iauConstellationForEcliptic(longitudeJ2000, Number.isFinite(latitudeJ2000) ? latitudeJ2000 : 0);
  position.eclipticLatitudeJ2000 = Number.isFinite(latitudeJ2000) ? latitudeJ2000 : null;
  position.ephemerisSource = source;
  const dailyMotionDeg = Number.isFinite(dailyMotionJ2000) ? dailyMotionJ2000 : null;
  position.dailyMotionDeg = dailyMotionDeg;
  position.motionState = classifyDailyMotion(dailyMotionDeg);
  position.retrograde = position.motionState === "retrograde";
  for (const house of chart.houses) {
    house.planets = house.planets.filter(item => item.body !== "Kiron");
  }
  const houseIndex = chart.houses.findIndex(house => house.name === sign);
  if (houseIndex >= 0) {
    const house = chart.houses[houseIndex];
    let within = longitude - bounds[signIndex];
    if (within < 0) within += 360;
    house.planets.push({
      body: "Kiron", value: longitude, within, sign, signIndex
    });
  }
  chart.chironEphemeris = {
    source,
    frame: "J2000 ecliptic",
    correction: "geometric",
    longitudeJ2000,
    longitude,
    dailyMotionDeg
  };
  return chart;
}


/**
 * Replace mean lunar nodes with the instantaneous ascending/descending node
 * derived from the JPL Horizons geocentric Moon state vector.
 */
export function applyJplLunarNodes(chart, northLongitudeJ2000, source = "NASA/JPL Horizons", dailyMotionJ2000 = null) {
  if (!chart || !Array.isArray(chart.positions) || !Array.isArray(chart.houses)) {
    throw new Error("Natal chart structure is invalid.");
  }
  if (!Number.isFinite(northLongitudeJ2000) || northLongitudeJ2000 < 0 || northLongitudeJ2000 >= 360) {
    throw new Error("JPL lunar-node longitude is invalid.");
  }
  const jd = Date.parse(chart.utc) / 86400000 + 2440587.5;
  if (!Number.isFinite(jd)) throw new Error("Natal UTC timestamp is invalid.");
  const d = jd - 2451543.5;
  const north = norm(northLongitudeJ2000);
  const points = [
    ["Severni lunin vozel", north],
    ["Juzni lunin vozel", norm(north + 180)]
  ];
  for (const [body, longitude] of points) {
    const sign = constellationForLongitude(longitude);
    const signIndex = names.indexOf(sign);
    const position = chart.positions.find(item => item.body === body);
    if (!position || signIndex < 0) throw new Error("Lunar node is missing from the natal chart.");
    position.eclipticLongitude = longitude;
    position.constellation = sign;
    position.astronomicalConstellation = iauConstellationForEcliptic(body === "Severni lunin vozel" ? northLongitudeJ2000 : norm(northLongitudeJ2000 + 180), 0);
    position.ephemerisSource = source;
    if (Number.isFinite(dailyMotionJ2000)) {
      position.dailyMotionDeg = dailyMotionJ2000;
      position.motionState = classifyDailyMotion(position.dailyMotionDeg);
      position.retrograde = position.motionState === "retrograde";
    }
    for (const house of chart.houses) {
      house.planets = house.planets.filter(item => item.body !== body);
    }
    const houseIndex = chart.houses.findIndex(house => house.name === sign);
    if (houseIndex >= 0) {
      let within = longitude - bounds[signIndex];
      if (within < 0) within += 360;
      chart.houses[houseIndex].planets.push({
        body, value: longitude, within, sign, signIndex
      });
    }
  }
  chart.lunarNodeEphemeris = {
    source,
    frame: "J2000 ecliptic",
    method: "instantaneous ascending node from the Moon's geocentric state vector",
    northLongitudeJ2000,
    northLongitude: north,
    southLongitude: norm(north + 180),
    dailyMotionJ2000,
    dailyMotion: Number.isFinite(dailyMotionJ2000) ? dailyMotionJ2000 : null,
    motionMethod: "central difference of JPL true-node longitudes at ±1 day"
  };
  return chart;
}


/** Replace the approximate lunar longitude with the JPL geocentric Moon vector. */
export function applyJplMoonLongitude(chart, longitudeJ2000, dailyMotionJ2000, source = "NASA/JPL Horizons", latitudeJ2000 = null) {
  if (!chart || !Array.isArray(chart.positions) || !Number.isFinite(longitudeJ2000) ||
      longitudeJ2000 < 0 || longitudeJ2000 >= 360) {
    throw new Error("JPL lunar position is invalid.");
  }
  const jd = Date.parse(chart.utc) / 86400000 + 2440587.5;
  if (!Number.isFinite(jd)) throw new Error("Natal UTC timestamp is invalid.");
  const d = jd - 2451543.5;
  const longitude = norm(longitudeJ2000);
  const sign = constellationForLongitude(longitude);
  const signIndex = names.indexOf(sign);
  const position = chart.positions.find(item => item.body === "Luna");
  if (!position || signIndex < 0) throw new Error("Moon is missing from the natal chart.");
  position.eclipticLongitude = longitude;
  position.constellation = sign;
  position.astronomicalConstellation = iauConstellationForEcliptic(longitudeJ2000, Number.isFinite(latitudeJ2000) ? latitudeJ2000 : 0);
  position.eclipticLatitudeJ2000 = Number.isFinite(latitudeJ2000) ? latitudeJ2000 : null;
  position.ephemerisSource = source;
  const motion = Number.isFinite(dailyMotionJ2000) ? dailyMotionJ2000 : null;
  position.dailyMotionDeg = motion;
  position.motionState = classifyDailyMotion(motion);
  position.retrograde = position.motionState === "retrograde";
  for (const house of chart.houses) {
    house.planets = house.planets.filter(item => item.body !== "Luna");
  }
  const houseIndex = chart.houses.findIndex(house => house.name === sign);
  if (houseIndex >= 0) {
    let within = longitude - bounds[signIndex];
    if (within < 0) within += 360;
    chart.houses[houseIndex].planets.push({
      body: "Luna", value: longitude, within, sign, signIndex
    });
  }
  chart.moonEphemeris = { source, frame: "J2000 ecliptic", longitudeJ2000, longitude, dailyMotionDeg: motion };
  return chart;
}


/**
 * Replace the analytical positions of the outer planets with geocentric
 * geometric JPL Horizons vectors in the fixed J2000 ecliptic frame.
 */
export function applyJplPlanetPositions(chart, planets, source = "NASA/JPL Horizons") {
  if (!chart || !Array.isArray(chart.positions) || !Array.isArray(chart.houses) || !planets || typeof planets !== "object") {
    throw new Error("Natal chart structure is invalid.");
  }
  const jd = Date.parse(chart.utc) / 86400000 + 2440587.5;
  if (!Number.isFinite(jd)) throw new Error("Natal UTC timestamp is invalid.");
  const d = jd - 2451543.5;
  const bodyNames = { Jupiter: "Jupiter", Saturn: "Saturn", Uran: "Uran", Neptun: "Neptun", Pluton: "Pluton" };
  const updated = [];
  for (const [key, body] of Object.entries(bodyNames)) {
    const item = planets[key];
    if (!item) continue;
    const longitudeJ2000 = item.longitudeJ2000;
    const dailyMotionJ2000 = item.dailyMotionJ2000;
    if (!Number.isFinite(longitudeJ2000) || longitudeJ2000 < 0 || longitudeJ2000 >= 360 ||
        !Number.isFinite(dailyMotionJ2000)) {
      throw new Error("JPL position or daily motion is invalid for " + body + ".");
    }
    const longitude = norm(longitudeJ2000);
    const sign = constellationForLongitude(longitude);
    const signIndex = names.indexOf(sign);
    const position = chart.positions.find(entry => entry.body === body);
    if (!position || signIndex < 0) throw new Error(body + " is missing from the natal chart.");
    const motion = dailyMotionJ2000;
    position.eclipticLongitude = longitude;
    position.constellation = sign;
    position.astronomicalConstellation = iauConstellationForEcliptic(longitudeJ2000, Number.isFinite(item.latitudeJ2000) ? item.latitudeJ2000 : 0);
    position.eclipticLatitudeJ2000 = Number.isFinite(item.latitudeJ2000) ? item.latitudeJ2000 : null;
    position.dailyMotionDeg = motion;
    position.motionState = classifyDailyMotion(motion);
    position.retrograde = position.motionState === "retrograde";
    position.ephemerisSource = source;
    for (const house of chart.houses) house.planets = house.planets.filter(entry => entry.body !== body);
    const houseIndex = chart.houses.findIndex(house => house.name === sign);
    if (houseIndex >= 0) {
      let within = longitude - bounds[signIndex];
      if (within < 0) within += 360;
      chart.houses[houseIndex].planets.push({ body, value: longitude, within, sign, signIndex });
    }
    updated.push(body);
  }
  chart.outerPlanetEphemeris = {
    source, frame: "J2000 ecliptic", correction: "geometric",
    bodies: updated
  };
  return chart;
}
