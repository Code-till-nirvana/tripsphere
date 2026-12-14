/* global process */
const STATIONS = {
  sehore:'SEH','sehore junction':'SEH',indore:'INDB','indore junction':'INDB',bhopal:'BPL','bhopal junction':'BPL',itarsi:'ET',
  ujjain:'UJN','ujjain junction':'UJN',dewas:'DWX',ratlam:'RTM','ratlam junction':'RTM',mhow:'MHOW',khandwa:'KNW',
  mumbai:'MMCT','mumbai central':'MMCT','mumbai csmt':'CSMT','thane':'TNA','kalyan':'KYN','kalyan junction':'KYN','vasai':'BSR',
  pune:'PUNE','pune junction':'PUNE','nagpur':'NGP','nagpur junction':'NGP','nashik':'NK','nashik road':'NK','aurangabad':'AWB','chhatrapati sambhajinagar':'AWB','kolhapur':'KOP','sangli':'SLI','miraj':'MRJ','solapur':'SUR','akola':'AK',
  delhi:'NDLS','new delhi':'NDLS','old delhi':'DLI','hazrat nizamuddin':'NZM',nizamuddin:'NZM','delhi sarai rohilla':'DEE','sarai rohilla':'DEE','anand vihar':'ANVR','gurugram':'GGN','gurgaon':'GGN','noida':'ANVR',
  jaipur:'JP','jaipur junction':'JP','ajmer':'AII','kota':'KOTA','kota junction':'KOTA','jodhpur':'JU','udaipur':'UDZ','bikaner':'BKN','alwar':'AWR',
  ahmedabad:'ADI','ahmedabad junction':'ADI','surat':'ST','vadodara':'BRC','vadodara junction':'BRC','rajkot':'RJT','gandhinagar':'GNC','anand':'ANND',
  agra:'AGC','agra cantt':'AGC','mathura':'MTJ','gwalior':'GWL','jhansi':'JHS','prayagraj':'PRYJ','allahabad':'PRYJ','varanasi':'BSBS','varanasi junction':'BSB',
  lucknow:'LKO','kanpur':'CNB','kanpur central':'CNB','gorakhpur':'GKP','bareilly':'BE','meerut':'MTC','ghaziabad':'GZB','ayodhya':'AY','ayodhya dham':'AY',
  patna:'PNBE','gaya':'GAYA','muzaffarpur':'MFP','bhagalpur':'BGP','ranchi':'RNC','dhanbad':'DHN','bokaro':'BKSC',
  bhubaneswar:'BBS','cuttack':'CTC','puri':'PURI','kolkata':'HWH','howrah':'HWH','sealdah':'SDAH','durgapur':'DGR',
  chennai:'MAS','chennai central':'MAS','coimbatore':'CBE','madurai':'MDU','salem':'SA','tiruchirappalli':'TPJ','trichy':'TPJ',
  bengaluru:'SBC','bangalore':'SBC','yesvantpur':'YPR','mysuru':'MYS','mysore':'MYS',
  hyderabad:'SC','secunderabad':'SC','vijayawada':'BZA','visakhapatnam':'VSKP','vizag':'VSKP','tirupati':'TPTY',
  goa:'MAO','madgaon':'MAO','panaji':'MAO','kochi':'ERS','ernakulam':'ERS','kozhikode':'CLT','thiruvananthapuram':'TVC','trivandrum':'TVC',
  chandigarh:'CDG','amritsar':'ASR','ludhiana':'LDH','jalandhar':'JUC','patiala':'PTA','dehradun':'DDN','haridwar':'HW',
  jabalpur:'JBP','rewa':'REWA','satna':'STA','sagar':'SGO','bhilai':'BIA','raipur':'R','bilaspur':'BSP','rourkela':'ROU',
  jamshedpur:'TATA','guwahati':'GHY','silchar':'SCL','siliguri':'NJP','new jalpaiguri':'NJP','shillong':'GHY',
  'nellore':'NLR','guntur':'GNT','warangal':'WL','rajahmundry':'RJY',
  'thrissur':'TCR','kottayam':'KTYM','kollam':'QLN'
};
function codeFor(value=''){
  const raw=String(value).trim();
  if(/^[A-Z]{2,5}$/.test(raw))return raw;
  const name=raw.split(',')[0].trim().toLowerCase();
  return STATIONS[name]||null;
}
function formatDate(value){
 const match=String(value||'').match(/^(\d{4})-(\d{2})-(\d{2})$/);
 if(match)return `${match[3]}-${match[2]}-${match[1]}`;
 const d=new Date(value);if(Number.isNaN(d.getTime()))return null;
 return `${String(d.getDate()).padStart(2,'0')}-${String(d.getMonth()+1).padStart(2,'0')}-${d.getFullYear()}`;
}
function routeUrl(from,to,date){
 const a=String(from).split(',')[0].trim().toLowerCase().replace(/[^a-z0-9]+/g,'-');
 const b=String(to).split(',')[0].trim().toLowerCase().replace(/[^a-z0-9]+/g,'-');
 const params=new URLSearchParams();
 if(date){params.set('date',date);params.set('journeyDate',date);params.set('doj',date);}
 return `https://www.confirmtkt.com/trains/${a}-to-${b}-train-tickets?${params.toString()}`;
}
function googleUrl(from,to,date){
 const params=new URLSearchParams({q:`${from} to ${to} trains on ${date||''} seat availability`});
 return `https://www.google.com/search?${params.toString()}`;
}
async function getRailCoreAvailability({ trainNumber, fromCode, toCode, date, trainClass }) {
 const key = process.env.RAILCORE_API_KEY;
 if (!key) return null;
 const url = new URL('https://ir.railcore.tech/v1/availability/seats');
 for (const [name, value] of Object.entries({ train_number: trainNumber, from: fromCode, to: toCode, date, class: trainClass, quota: 'GN' })) url.searchParams.set(name, value);
 try {
   const response = await fetch(url, { headers: { Accept: 'application/json', 'X-RailCore-Key': key }, signal: AbortSignal.timeout(9000) });
   const payload = await response.json().catch(() => ({}));
   if (!response.ok || payload.success === false) return { available: false, reason: payload.error?.message || payload.message || `RailCore returned HTTP ${response.status}` };
   const data = payload.data || payload;
   const item = (data.classes || []).find((entry) => String(entry.class_code || entry.class || '').toUpperCase() === trainClass);
   if (!item) return { available: false, reason: 'No class availability was returned for this train.' };
   return {
     available: true, class: item.class_code || trainClass, status: item.status || 'UNKNOWN',
     availabilityText: item.availability_text || item.status || 'Status unknown',
     availableCount: Number.isFinite(item.available_count) ? item.available_count : null,
     waitlistCount: Number.isFinite(item.waitlist_count) ? item.waitlist_count : null,
     racCount: Number.isFinite(item.rac_count) ? item.rac_count : null,
     fare: Number.isFinite(Number(item.total_fare ?? item.fare)) ? Number(item.total_fare ?? item.fare) : null,
     lastUpdatedAt: item.last_updated_at || payload.meta?.timestamp || null,
     confirmationProbability: item.confirmation_probability || null
   };
 } catch (error) {
   console.error('RailCore availability failed:', error);
   return { available: false, reason: 'Rail availability provider is temporarily unavailable.' };
 }
}
function abhibusTrainUrl(fromCode, toCode, ddmmyyyy) {
  return `https://trains.abhibus.com/trains/from/${encodeURIComponent(fromCode)}/to/${encodeURIComponent(toCode)}/${encodeURIComponent(ddmmyyyy)}`;
}
function redbusTrainUrl(fromCode, toCode, isoDate) {
  const doj = String(isoDate || '').replace(/-/g, '');
  return `https://www.redbus.in/railways/search?src=${encodeURIComponent(fromCode)}&dst=${encodeURIComponent(toCode)}&doj=${encodeURIComponent(doj)}`;
}
function normalizeConfirmTkt(trainList = [], fromCode, toCode, formattedDate, isoDate) {
  const bookingUrl = abhibusTrainUrl(fromCode, toCode, formattedDate);
  const redbusUrl = redbusTrainUrl(fromCode, toCode, isoDate);
  return (Array.isArray(trainList) ? trainList : []).map((item) => {
    const cache = item.availabilityCache || {};
    const classOrder = Array.isArray(item.avlClassesSorted) && item.avlClassesSorted.length
      ? item.avlClassesSorted
      : Object.keys(cache);
    const classes = classOrder
      .map((code) => {
        const entry = cache[code];
        const fare = Number(entry?.fare);
        return {
          class: code,
          fare: Number.isFinite(fare) && fare > 0 ? fare : null,
          availabilityText: entry?.availabilityDisplayName || entry?.regretDisplayName || entry?.availability || 'Check availability',
          status: entry?.predictionDisplayName || entry?.prediction || entry?.availabilityDisplayName || 'Check availability',
          confirmStatus: entry?.confirmTktStatus || '',
          lastUpdatedAt: entry?.cacheTime || null,
          predictionPercentage: Number.isFinite(Number(entry?.predictionPercentage)) ? Number(entry.predictionPercentage) : null,
        };
      })
      .filter((c) => c.class);

    return {
      id: String(item.trainNumber || ''),
      trainNumber: String(item.trainNumber || ''),
      trainName: String(item.trainName || 'Train service'),
      departureStation: item.fromStnCode || fromCode,
      departureStationName: item.fromStnName || '',
      arrivalStation: item.toStnCode || toCode,
      arrivalStationName: item.toStnName || '',
      departure: item.departureTime || '—',
      arrival: item.arrivalTime || '—',
      duration: Number(item.duration) || '—',
      distanceKm: Number(item.distance) || null,
      hasPantry: Boolean(item.hasPantry),
      trainRating: Number(item.trainRating) > 0 ? Number(item.trainRating) : null,
      runDays: item.runningDays || '',
      availableClasses: classOrder,
      classes,
      bookingUrl,
      redbusUrl,
    };
  }).filter((item) => item.trainNumber);
}
function normalizeRailRadar(payload, fromCode, toCode) {
 const trains = payload?.data?.trains || [];
 return Array.isArray(trains) ? trains.map((item) => {
   const train = item.train || {};
   return {
     id: train.number || '', trainNumber: train.number || '', trainName: train.name || 'Train service',
     departureStation: item.from?.name || fromCode, arrivalStation: item.to?.name || toCode,
     departure: item.from?.departure || '—', arrival: item.to?.arrival || '—',
     duration: Number(item.duration) || '—', distanceKm: Number(item.distance) || null,
     intermediateStops: Number(item.totalHaltsBetween) || 0, runDays: train.runDays || [],
     liveStatus: item.live || null, classes: Array.isArray(train.classes) ? train.classes.map((code) => ({ class: code, status: 'Fare and availability not supplied' })) : []
   };
 }).filter((item) => item.trainNumber) : [];
}
export default async function handler(req,res){
 const q=req.query||{};
 if(q.action==='stations'){
   const query=String(q.q||'').trim();
   if(query.length<2)return res.status(200).json({stations:[],source:'Station lookup'});
   if(process.env.RAILRADAR_API_KEY){
     try{
       const url=`https://api.railradar.in/v1/lookup/search/stations?q=${encodeURIComponent(query)}&limit=12`;
       const response=await fetch(url,{headers:{Accept:'application/json',Authorization:`Bearer ${process.env.RAILRADAR_API_KEY}`},signal:AbortSignal.timeout(5000)});
       if(!response.ok)throw new Error(`RailRadar HTTP ${response.status}`);
       const payload=await response.json();
       return res.status(200).json({stations:(payload.data||[]).map((station)=>({code:station.code,name:station.name,city:station.city||''})),source:'RailRadar station search'});
     }catch(error){console.error('RailRadar station search failed:',error);}
   }
   const term=query.toLowerCase();
   const stations=Object.entries(STATIONS).filter(([name])=>name.includes(term)).slice(0,12).map(([name,code])=>({code,name:name.replace(/\b\w/g,(char)=>char.toUpperCase()),city:name}));
   return res.status(200).json({stations,source:'TripSphere station directory'});
 }
 const from=q.from||'';const to=q.to||'';const fromCode=codeFor(from);const toCode=codeFor(to);const indiaDate=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());const date=q.date||indiaDate;const formatted=formatDate(date);
 const abhibusUrl = fromCode && toCode && formatted ? abhibusTrainUrl(fromCode, toCode, formatted) : routeUrl(from, to, formatted);
 const redbusUrl = fromCode && toCode && date ? redbusTrainUrl(fromCode, toCode, date) : '';
 const base={from:fromCode||from,to:toCode||to,date:formatted||date,bookingUrl:abhibusUrl,redbusUrl,searchUrl:googleUrl(from,to,formatted),updatedAt:new Date().toISOString()};
 if(!fromCode||!toCode||!formatted){return res.status(200).json({...base,live:false,fallback:true,trains:[],source:'Rail schedule search',error:'Station lookup is not available for this city yet. Use the official rail search below.'});}
 if(fromCode===toCode)return res.status(400).json({live:false,trains:[],error:'Origin and destination railway stations must be different.'});
 if(process.env.RAILCORE_API_KEY){
   try{
     const selectedClass=String(q.trainClass || 'SL').toUpperCase();
     const url=new URL('https://ir.railcore.tech/v1/routes/trains');
     for(const [name,value] of Object.entries({from:fromCode,to:toCode,date,quota:'GN',match:'city'}))url.searchParams.set(name,value);
     const response=await fetch(url,{headers:{Accept:'application/json','X-RailCore-Key':process.env.RAILCORE_API_KEY},signal:AbortSignal.timeout(12000)});
     const payload=await response.json().catch(()=>({}));
     if(!response.ok||payload.success===false)throw new Error(payload.error?.message||payload.message||`RailCore HTTP ${response.status}`);
     const data=payload.data||payload;
     const raw=Array.isArray(data.trains)?data.trains:[];
     const trains=await Promise.all(raw.slice(0,6).map(async(item)=>{
       const trainNumber=String(item.train_number||item.number||'');
       const availability=await getRailCoreAvailability({trainNumber,fromCode,toCode,date,trainClass:selectedClass});
       return {
         id:trainNumber,trainNumber,trainName:item.train_name||item.name||'Train service',
         departureStation:fromCode,arrivalStation:toCode,
         departure:item.departure_time||item.departure||'—',arrival:item.arrival_time||item.arrival||'—',
         duration:Number(item.duration_minutes||item.duration)||'—',
         distanceKm:Number(item.distance_km)||null,runDays:item.running_days||[],
         classes:availability?[{class:selectedClass,...availability}]:[],
         availableClasses:Array.isArray(item.classes)?item.classes:[]
       };
     }));
     return res.status(200).json({...base,live:false,fallback:false,source:'RailCore trains + class availability',updatedAt:payload.meta?.timestamp||new Date().toISOString(),trains,inventoryNote:'Train schedules are from RailCore. The selected class fare and availability are checked separately; each result shows the provider update time. RailCore is independent and not affiliated with Indian Railways.'});
   }catch(error){
     console.error('RailCore route search failed:',error);
     return res.status(200).json({...base,live:false,fallback:true,providerAvailable:false,source:'RailCore unavailable',trains:[],error:'RailCore could not return trains for this route and date.',inventoryNote:'Check the API key, plan scope, station codes and provider status.'});
   }
 }
 if(process.env.RAILRADAR_API_KEY){
   try{
     const live = date === indiaDate;
     const url=`https://api.railradar.in/v1/trains/between/${encodeURIComponent(fromCode)}/${encodeURIComponent(toCode)}?date=${encodeURIComponent(date)}&byCity=true&live=${live}`;
     const response=await fetch(url,{headers:{Accept:'application/json',Authorization:`Bearer ${process.env.RAILRADAR_API_KEY}`},signal:AbortSignal.timeout(7000)});
     if(!response.ok)throw new Error(`RailRadar HTTP ${response.status}`);
     const payload=await response.json();
     const trains=normalizeRailRadar(payload,fromCode,toCode);
     const selectedClass=String(q.trainClass || 'SL').toUpperCase();
     const enriched=process.env.RAILCORE_API_KEY
       ? await Promise.all(trains.slice(0,8).map(async (train) => ({ ...train, classes: await getRailCoreAvailability({ trainNumber: train.trainNumber, fromCode, toCode, date, trainClass: selectedClass }).then((availability) => availability ? [{ class: selectedClass, ...availability }] : []) })))
       : trains;
     return res.status(200).json({...base,live:false,fallback:false,source:'RailRadar schedules + RailCore availability',updatedAt:payload.meta?.timestamp||new Date().toISOString(),trains:enriched,inventoryNote:process.env.RAILCORE_API_KEY?'Class-wise fare and availability are supplied by RailCore for the selected class; check each timestamp before relying on it.':'Schedules only. Add RAILCORE_API_KEY to Netlify to enable class-wise fares and seat availability.'});
   }catch(error){
     console.error('RailRadar request failed:',error);
   }
 }
 try {
   const url = new URL('https://cttrainsapi.confirmtkt.com/api/v1/trains/search');
   url.searchParams.set('sourceStationCode', fromCode);
   url.searchParams.set('destinationStationCode', toCode);
   url.searchParams.set('addAvailabilityCache', 'true');
   url.searchParams.set('sortBy', 'DEFAULT');
   url.searchParams.set('dateOfJourney', formatted);
   url.searchParams.set('enableNearby', 'true');
   const response = await fetch(url, {
     headers: {
       Accept: 'application/json',
       Origin: 'https://trains.abhibus.com',
       Referer: 'https://trains.abhibus.com/',
       'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
     },
     signal: AbortSignal.timeout(9000),
   });
   if (!response.ok) throw new Error(`AbhiBus Trains HTTP ${response.status}`);
   const payload = await response.json();
   const trains = normalizeConfirmTkt(payload?.data?.trainList, fromCode, toCode, formatted, date);
   return res.status(200).json({
     ...base,
     live: true,
     fallback: false,
     providerAvailable: true,
     source: 'AbhiBus Trains',
     updatedAt: new Date().toISOString(),
     trains,
     inventoryNote: trains.length
       ? 'Showing live train schedules, class-wise fares, and seat availability from AbhiBus Trains. Book on AbhiBus or RedBus.'
       : 'No direct trains were returned for this route and date.',
   });
 } catch (error) {
   console.error('AbhiBus Trains search failed:', error);
 }
 return res.status(200).json({...base,live:false,fallback:true,providerAvailable:false,source:'AbhiBus Trains unavailable',trains:[],inventoryNote:'Live train search is temporarily unavailable. Use AbhiBus or RedBus below.',error:'Train search is temporarily unavailable.'});
}

