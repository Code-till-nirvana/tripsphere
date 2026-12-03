/* global process */
export default async function handler(req, res) {
  const city = String(req.query?.city || '').trim();
  if (!city) return res.status(400).json({ available: false, error: 'Choose an origin city to check fuel prices.' });
  try {
    const prices = {};
    const cityKey = city.toLowerCase().replace(/\s+/g,' ').trim();
    // Open, PPAC-attributed daily metro series. Only its four covered cities are eligible.
    const metro = {delhi:'delhi', 'new delhi':'delhi',mumbai:'mumbai',chennai:'chennai',kolkata:'kolkata'};
    if (metro[cityKey]) {
      const url = new URL('https://india-petroleum-api.vercel.app/v1/latest');
      url.searchParams.set('city', metro[cityKey]);
      const response = await fetch(url, { headers: { Accept:'application/json' }, signal: AbortSignal.timeout(6000) });
      if (response.ok) {
        const payload = await response.json();
        const rows = Array.isArray(payload.data) ? payload.data : [];
        for (const row of rows) {
          const type = String(row.fuel || row.fuel_type || '').toLowerCase();
          const amount = Number(row.price ?? row.value);
          if (['petrol','diesel'].includes(type) && Number.isFinite(amount) && amount > 0) prices[type] = {amount,unit:'INR/litre'};
        }
        if (Object.keys(prices).length) return res.status(200).json({available:true,city,prices,source:'PPAC metro retail price series (via India Petroleum API)',updatedAt:payload.updated_at||payload.date||new Date().toISOString(),coverage:'Delhi, Mumbai, Chennai and Kolkata only',reason:'Values are PPAC metro-city retail prices. Other cities and CNG/electricity are not covered by this free source.'});
      }
    }
    // Optional normalized provider for cities/fuels outside the public PPAC metro dataset.
    const endpoint = process.env.FUEL_PRICE_API_URL;
    if (endpoint) {
      const url = new URL(endpoint); url.searchParams.set('city', city);
      const headers = {Accept:'application/json'};
      if (process.env.FUEL_PRICE_API_KEY) headers.Authorization = `Bearer ${process.env.FUEL_PRICE_API_KEY}`;
      const response = await fetch(url,{headers,signal:AbortSignal.timeout(6000)});
      if (response.ok) {
        const data=await response.json();
        for (const type of ['petrol','diesel','cng','electricity']) {
          const item=data.prices?.[type];
          if (Number.isFinite(Number(item?.amount))&&Number(item.amount)>0) prices[type]={amount:Number(item.amount),unit:item.unit||''};
        }
        if (Object.keys(prices).length) return res.status(200).json({available:true,city:data.city||city,prices,source:data.source||'Configured fuel provider',updatedAt:data.updatedAt||null});
      }
    }
    return res.status(200).json({available:false,city,source:'',updatedAt:null,prices,reason:'No free published current fuel-price feed covers this city. Automatic PPAC metro prices are limited to Delhi, Mumbai, Chennai and Kolkata; configure a provider for other cities.'});
  } catch (error) {
    console.error('Fuel price provider failed:', error);
    return res.status(200).json({ available: false, city, prices: {}, source: '', updatedAt: null, reason: 'Fuel prices are temporarily unavailable from the configured provider.' });
  }
}

