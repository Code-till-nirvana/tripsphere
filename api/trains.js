/* global process */
const STATIONS = {
  sehore:'SEH','sehore junction':'SEH',indore:'INDB','indore junction':'INDB',bhopal:'BPL','bhopal junction':'BPL',itarsi:'ET',
  ujjain:'UJN','ujjain junction':'UJN',dewas:'DWX',ratlam:'RTM','ratlam junction':'RTM',mhow:'MHOW',khandwa:'KNW',
  mumbai:'MMCT','mumbai central':'MMCT','mumbai csmt':'CSMT','thane':'TNA','kalyan':'KYN','kalyan junction':'KYN','vasai':'BSR',
  pune:'PUNE','pune junction':'PUNE','nagpur':'NGP','nagpur junction':'NGP','nashik':'NK','nashik road':'NK','aurangabad':'AWB','chhatrapati sambhajinagar':'AWB','kolhapur':'KOP','sangli':'SLI','miraj':'MRJ','solapur':'SUR','akola':'AK',
  delhi:'NDLS','new delhi':'NDLS','old delhi':'DLI','anand vihar':'ANVR','gurugram':'GGN','gurgaon':'GGN','noida':'ANVR',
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
 const base={from:fromCode||from,to:toCode||to,date:formatted||date,bookingUrl:routeUrl(from,to,formatted),searchUrl:googleUrl(from,to,formatted),updatedAt:new Date().toISOString()};
 if(!fromCode||!toCode||!formatted){return res.status(200).json({...base,live:false,fallback:true,trains:[],source:'Rail schedule search',error:'Station lookup is not available for this city yet. Use the official rail search below.'});}
 if(fromCode===toCode)return res.status(400).json({live:false,trains:[],error:'Origin and destination railway stations must be different.'});
 if(process.env.RAILRADAR_API_KEY){
   try{
     const live = date === indiaDate;
     const headers={Accept:'application/json',Authorization:`Bearer ${process.env.RAILRADAR_API_KEY}`};
     const requestedUrl=`https://api.railradar.in/v1/trains/between/${encodeURIComponent(fromCode)}/${encodeURIComponent(toCode)}?date=${encodeURIComponent(date)}&byCity=true&live=${live}`;
     let response=await fetch(requestedUrl,{headers,signal:AbortSignal.timeout(7000)});
     let payload=response.ok?await response.json():null;
     let trains=payload?normalizeRailRadar(payload,fromCode,toCode):[];
     let timetableFallback=false;
     // A date-filtered empty result can mean no service on that weekday, or a source-side date mismatch.
     // Fetch the route timetable once without a date so the user sees useful train options to verify.
     if(!response.ok || trains.length===0){
       const timetableUrl=`https://api.railradar.in/v1/trains/between/${encodeURIComponent(fromCode)}/${encodeURIComponent(toCode)}?byCity=true&live=false`;
       response=await fetch(timetableUrl,{headers,signal:AbortSignal.timeout(7000)});
       if(response.ok){
         payload=await response.json();
         trains=normalizeRailRadar(payload,fromCode,toCode);
         timetableFallback=true;
       }
     }
     return res.status(200).json({...base,live:false,fallback:timetableFallback,source:'RailRadar schedule',updatedAt:payload?.meta?.timestamp||new Date().toISOString(),trains,inventoryNote:timetableFallback?'Route timetable shown without date filtering. Verify running day and selected-date availability with a booking provider; fares and seats are not included.':'Date-filtered schedule; fares and seat availability are not included.',selectedDate:date});
   }catch(error){
     console.error('RailRadar request failed:',error);
   }
 }
 const fallbackUrl=(provider)=>{const params=new URLSearchParams({from,to,date:formatted||date});return provider==='abhibus'? `https://trains.abhibus.com/trains/from/${encodeURIComponent(fromCode)}/to/${encodeURIComponent(toCode)}/${encodeURIComponent(formatted||date)}`:provider==='etrain'?'https://etrain.info/in':provider==='redrail'?'https://www.redbus.in/railways':'https://www.confirmtkt.com/';};
 return res.status(200).json({...base,live:false,fallback:true,providerAvailable:false,source:'External timetable search',trains:[],fallbackLinks:[{name:'AbhiBus trains',url:fallbackUrl('abhibus')},{name:'redRail',url:fallbackUrl('redrail')},{name:'etrain.info',url:fallbackUrl('etrain')},{name:'ConfirmTkt',url:fallbackUrl('confirmtkt')}],inventoryNote:'Connect RAILRADAR_API_KEY for in-app schedules. External providers can check exact dates, fares and seats; these links do not imply that inventory was fetched into TripSphere.',error:'No authorized schedule provider is configured.'});
}

