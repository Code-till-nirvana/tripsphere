/* global process */
export default async function handler(req, res) {
  const { origin = '', destination = '', date = '', returnDate = '' } = req.query || {};
  if (!origin.trim() || !destination.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return res.status(400).json({ available: false, flights: [], error: 'Provide origin, destination and a valid departure date.' });
  try {
    const airports={bhopal:'BHO',delhi:'DEL','new delhi':'DEL',mumbai:'BOM',indore:'IDR',pune:'PNQ',bangalore:'BLR',bengaluru:'BLR',hyderabad:'HYD',chennai:'MAA',kolkata:'CCU',ahmedabad:'AMD',goa:'GOI',jaipur:'JAI',lucknow:'LKO',nagpur:'NAG',varanasi:'VNS',kochi:'COK',patna:'PAT',raipur:'RPR',jabalpur:'JLR'};
    const originCode=airports[origin.toLowerCase().trim()];
    const destinationCode=airports[destination.toLowerCase().trim()];
    const apiKey=process.env.IGNAV_API_KEY;
    if(apiKey&&originCode&&destinationCode){
      const endpoint=returnDate?'https://ignav.com/api/fares/round-trip':'https://ignav.com/api/fares/one-way';
      const body=returnDate?{origin:originCode,destination:destinationCode,departure_date:date,return_date:returnDate,market:'IN'}:{origin:originCode,destination:destinationCode,departure_date:date,market:'IN'};
      const response=await fetch(endpoint,{method:'POST',headers:{Accept:'application/json','Content-Type':'application/json','X-Api-Key':apiKey},body:JSON.stringify(body),signal:AbortSignal.timeout(10000)});
      if(response.ok){
        const data=await response.json();
        const list=Array.isArray(data.itineraries)?data.itineraries:[];
        const flights=list.map((item,index)=>{
          const leg=item.outbound||item.legs?.[0]||{};
          const segments=Array.isArray(leg.segments)?leg.segments:[];
          const first=segments[0]||{},last=segments.at(-1)||{};
          const departure=first.departure?.time||first.departure_time||first.departure||'';
          const arrival=last.arrival?.time||last.arrival_time||last.arrival||'';
          const duration=Number(leg.duration_minutes??leg.durationMinutes);
          return {id:String(item.ignav_id||item.id||index),airline:segments.map((seg)=>seg.airline?.name||seg.airline_name||'').filter(Boolean).join(' / ')||'Airline itinerary',flightNumber:segments.map((seg)=>seg.flight_number||seg.flightNumber||'').filter(Boolean).join(' / '),departure:String(departure),arrival:String(arrival),durationMinutes:Number.isFinite(duration)?duration:null,stops:Math.max(0,segments.length-1),price:Number(item.price?.amount??item.total_price??item.price)||null,baggage:'Confirm with booking provider',bookingUrl:String(item.booking_url||'')};
        });
        return res.status(200).json({available:flights.length>0,flights,source:'Ignav fare search',updatedAt:data.observed_at||new Date().toISOString(),reason:flights.length?'':'No itineraries were returned for this route and date.'});
      }
      throw new Error(`Ignav returned ${response.status}`);
    }
    const endpoint=process.env.FLIGHT_SEARCH_API_URL;
    if(endpoint){
      const url=new URL(endpoint);
      for(const [key,value] of Object.entries({origin,destination,date,returnDate}))if(value)url.searchParams.set(key,value);
      const headers={Accept:'application/json'};
      if(process.env.FLIGHT_SEARCH_API_KEY)headers.Authorization=`Bearer ${process.env.FLIGHT_SEARCH_API_KEY}`;
      const response=await fetch(url,{headers,signal:AbortSignal.timeout(8000)});
      if(response.ok){
        const data=await response.json();
        const flights=(Array.isArray(data.flights)?data.flights:[]).map((flight,index)=>({id:String(flight.id||flight.flightNumber||index),airline:String(flight.airline||''),flightNumber:String(flight.flightNumber||''),departure:String(flight.departure||''),arrival:String(flight.arrival||''),durationMinutes:Number(flight.durationMinutes)||null,stops:flight.stops!==null&&flight.stops!==undefined&&Number.isFinite(Number(flight.stops))?Number(flight.stops):null,price:Number.isFinite(Number(flight.price))&&Number(flight.price)>0?Number(flight.price):null,baggage:String(flight.baggage||''),bookingUrl:String(flight.bookingUrl||'')}));
        return res.status(200).json({available:flights.length>0,flights,source:data.source||'Configured flight provider',updatedAt:data.updatedAt||null,reason:flights.length?'':'No matching flights returned.'});
      }
      throw new Error(`Flight provider returned ${response.status}`);
    }
    return res.status(200).json({available:false,flights:[],source:'Google Flights external search',updatedAt:null,reason:originCode&&destinationCode?'Configure IGNAV_API_KEY for in-app fare results. Google Flights can still be opened for this exact route and date.':'Airport codes are not mapped for this city; use Google Flights external search.',externalSearchUrl:`https://www.google.com/travel/flights?q=${encodeURIComponent(`Flights from ${origin} to ${destination} on ${date}`)}`});

  } catch (error) {
    console.error('Flight search provider failed:', error);
    return res.status(200).json({ available: false, flights: [], source: '', updatedAt: null, reason: 'Flight search is temporarily unavailable from the configured provider.' });
  }
}

