/* global process */
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ available: false, complete: false, plazas: [], error: 'Use POST for a toll route query.' });
  const coordinates = req.body?.coordinates;
  const vehicleType = String(req.body?.vehicleType || 'car');
  if (!Array.isArray(coordinates) || coordinates.length < 2) return res.status(400).json({ available: false, complete: false, plazas: [], error: 'A valid route is required.' });
  const endpoint = process.env.TOLL_PRICE_API_URL;
  if (!endpoint) return res.status(200).json({ available: false, complete: false, plazas: [], total: null, source: '', updatedAt: null, reason: 'No verified toll-rate provider is configured. Missing rates are not treated as zero.' });
  try {
    const headers = { Accept: 'application/json', 'Content-Type': 'application/json' };
    if (process.env.TOLL_PRICE_API_KEY) headers.Authorization = `Bearer ${process.env.TOLL_PRICE_API_KEY}`;
    const response = await fetch(endpoint, { method: 'POST', headers, body: JSON.stringify({ coordinates, vehicleType }), signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error(`Provider returned ${response.status}`);
    const data = await response.json();
    const plazas = Array.isArray(data.plazas) ? data.plazas.filter((item) => item && typeof item.name === 'string').map((item) => ({ name: item.name, charge: item.charge !== null && item.charge !== undefined && Number.isFinite(Number(item.charge)) && Number(item.charge) >= 0 ? Number(item.charge) : null, currency: item.currency || 'INR' })) : [];
    const complete = data.complete === true && plazas.every((item) => Number.isFinite(item.charge));
    const total = complete && Number.isFinite(Number(data.total)) ? Number(data.total) : null;
    return res.status(200).json({ available: plazas.length > 0, complete, plazas, total, source: data.source || '', updatedAt: data.updatedAt || null, reason: complete ? '' : 'Toll coverage or rates are incomplete; verify before travel.' });
  } catch (error) {
    console.error('Toll provider failed:', error);
    return res.status(200).json({ available: false, complete: false, plazas: [], total: null, source: '', updatedAt: null, reason: 'Toll rates are temporarily unavailable from the configured provider.' });
  }
}

