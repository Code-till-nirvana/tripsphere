/* global process */
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ available: false, complete: false, plazas: [], error: 'Use POST for a toll route query.' });
  const coordinates = req.body?.coordinates;
  const vehicleType = String(req.body?.vehicleType || 'car');
  if (!Array.isArray(coordinates) || coordinates.length < 2) return res.status(400).json({ available: false, complete: false, plazas: [], error: 'A valid route is required.' });
  try {
    // Public open dataset: geospatial candidates with published per-vehicle toll tariffs.
    const response = await fetch('https://raw.githubusercontent.com/ForceGT/india-toll-plazas/main/data/latest.json',{headers:{Accept:'application/json'},signal:AbortSignal.timeout(9000)});
    if (!response.ok) throw new Error(`Toll dataset returned ${response.status}`);
    const rows=await response.json();
    if (!Array.isArray(rows)) throw new Error('Toll dataset format was not an array.');
    const vehicleKeys={car:['car_single','car_single_trip'],petrol:['car_single','car_single_trip'],diesel:['car_single','car_single_trip'],electric:['car_single','car_single_trip'],cng:['car_single','car_single_trip'],bus:['bus_single','bus_single_trip'],truck:['multi_axle_single','truck_single']};
    const rateKeys=vehicleKeys[vehicleType]||vehicleKeys.car;
    const coords=coordinates.map((p)=>Array.isArray(p)?[Number(p[0]),Number(p[1])]:[Number(p.lng??p.lon),Number(p.lat)]).filter(([lng,lat])=>Number.isFinite(lng)&&Number.isFinite(lat));
    if (coords.length<2) throw new Error('Route coordinates are invalid.');
    const sample=(line,step)=>line.filter((_,i)=>i%step===0);
    const step=Math.max(1,Math.floor(coords.length/180));
    const points=sample(coords,step);
    if(points.at(-1)!==coords.at(-1))points.push(coords.at(-1));
    const distances=[];
    const haversine=(a,b)=>{const rad=Math.PI/180,dLat=(b[1]-a[1])*rad,dLng=(b[0]-a[0])*rad,lat1=a[1]*rad,lat2=b[1]*rad;const h=Math.sin(dLat/2)**2+Math.cos(lat1)*Math.cos(lat2)*Math.sin(dLng/2)**2;return 6371000*2*Math.atan2(Math.sqrt(h),Math.sqrt(1-h));};
    const pointSegmentDistance=(p,a,b)=>{
      const lat0=((a[1]+b[1])/2)*Math.PI/180, scaleX=Math.cos(lat0)*111320, scaleY=110540;
      const px=p[0]*scaleX,py=p[1]*scaleY, ax=a[0]*scaleX,ay=a[1]*scaleY,bx=b[0]*scaleX,by=b[1]*scaleY;
      const dx=bx-ax,dy=by-ay,len=dx*dx+dy*dy,t=len?Math.max(0,Math.min(1,((px-ax)*dx+(py-ay)*dy)/len)):0;
      return Math.hypot(px-(ax+t*dx),py-(ay+t*dy));
    };
    const candidates=rows.filter((item)=>item.active!==false&&Number.isFinite(Number(item.latitude))&&Number.isFinite(Number(item.longitude))).map((item)=>{
      const point=[Number(item.longitude),Number(item.latitude)];
      let nearest=Infinity,along=0,travelled=0;
      for(let i=1;i<points.length;i++){const segment=pointSegmentDistance(point,points[i-1],points[i]);const length=haversine(points[i-1],points[i]);if(segment<nearest){nearest=segment;along=travelled+length/2;}travelled+=length;}
      return {item,nearest,along};
    }).filter(({nearest})=>nearest<1200).sort((a,b)=>a.along-b.along);
    const seen=new Set(),plazas=[];
    for(const {item} of candidates){
      const id=String(item.tollplaza_id??item.tollplaza_code??item.tollplaza_name);
      if(seen.has(id))continue;seen.add(id);
      const raw=item[rateKeys.find((key)=>item[key]!=null)]??null;
      const amount=raw==null?null:Number(String(raw).replace(/[^0-9.]/g,''));
      plazas.push({name:item.tollplaza_name||item.name||'Toll plaza',charge:Number.isFinite(amount)&&amount>=0?amount:null,currency:'INR',latitude:Number(item.latitude),longitude:Number(item.longitude),confidence:item.data_confidence||'unknown',dataSource:item.data_source||'unknown',lastUpdated:item.last_updated||null,distanceFromRouteMeters:Math.round(candidates.find((x)=>x.item===item)?.nearest||0)});
    }
    const fresh=rows.find((r)=>r.last_updated)?.last_updated||null;
    return res.status(200).json({available:plazas.length>0,complete:false,plazas,total:null,source:'ForceGT India toll plazas (open dataset; candidate matches)',updatedAt:fresh,reason:plazas.length?'Nearby toll plazas matched to the road geometry. This is not proof that every plaza on the route is included; rates must be checked against current FASTag/NHAI notices. No complete route total is claimed.':'No toll plaza from the published dataset matched this route within 1.2 km.'});
  } catch (error) {
    console.error('Open toll dataset lookup failed:',error);
    const endpoint=process.env.TOLL_PRICE_API_URL;
    if(endpoint){
      try{
        const headers={Accept:'application/json','Content-Type':'application/json'};
        if(process.env.TOLL_PRICE_API_KEY)headers.Authorization=`Bearer ${process.env.TOLL_PRICE_API_KEY}`;
        const response=await fetch(endpoint,{method:'POST',headers,body:JSON.stringify({coordinates,vehicleType}),signal:AbortSignal.timeout(8000)});
        if(response.ok){
          const data=await response.json();
          const plazas=Array.isArray(data.plazas)?data.plazas.map((item)=>({name:item.name,charge:item.charge!=null&&Number.isFinite(Number(item.charge))?Number(item.charge):null,currency:item.currency||'INR'})):[];
          const complete=data.complete===true&&plazas.length>0&&plazas.every((p)=>p.charge!=null);
          return res.status(200).json({available:plazas.length>0,complete,plazas,total:complete&&Number.isFinite(Number(data.total))?Number(data.total):null,source:data.source||'Configured toll provider',updatedAt:data.updatedAt||null,reason:complete?'':'Configured toll provider returned incomplete coverage.'});
        }
      }catch(providerError){console.error('Configured toll provider failed:',providerError);}
    }
    return res.status(200).json({available:false,complete:false,plazas:[],total:null,source:'',updatedAt:null,reason:'The free toll dataset could not be reached. Complete route coverage and a payable total are not available.'});
  }
  } catch (error) {
    console.error('Toll provider failed:', error);
    return res.status(200).json({ available: false, complete: false, plazas: [], total: null, source: '', updatedAt: null, reason: 'Toll rates are temporarily unavailable from the configured provider.' });
  }
}

