/**
 * trip-route: road route between two points in Bangladesh for the trip share
 * card. Calls openrouteservice (HeiGIT) with the server-side ORS_API_KEY and
 * returns the distance and a thinned path (≤ 160 points) — never the key.
 *
 * POST { from: { lat, lng }, to: { lat, lng } }  (signed-in users only)
 * 200  { km: number, min: number (driving time), path: [lat, lng][] }
 */
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

type P = { lat: number; lng: number };
// Generous box around Bangladesh (and the border areas routes may touch).
const inBd = (p: unknown): p is P => {
  const q = p as P;
  return !!q && Number.isFinite(q.lat) && Number.isFinite(q.lng) && q.lat > 20 && q.lat < 27.5 && q.lng > 87.5 && q.lng < 93.5;
};

/** Keep every n-th point (plus the ends) so the path stays light. */
function thin(coords: [number, number][], max = 160): [number, number][] {
  if (coords.length <= max) return coords;
  const step = (coords.length - 1) / (max - 1);
  return Array.from({ length: max }, (_, i) => coords[Math.round(i * step)]);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json(405, { error: 'method_not_allowed' });

  const auth = req.headers.get('Authorization') ?? '';
  if (!auth.startsWith('Bearer ')) return json(401, { error: 'sign_in_required' });
  const key = Deno.env.get('TERRAVA_PUBLISHABLE_KEY') ?? Deno.env.get('SUPABASE_ANON_KEY');
  const ors = Deno.env.get('ORS_API_KEY');
  if (!key || !ors) return json(500, { error: 'not_configured' });
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: userData } = await sb.auth.getUser(auth.slice(7));
  if (!userData?.user) return json(401, { error: 'sign_in_required' });

  let from: P, to: P;
  try {
    const body = await req.json();
    if (!inBd(body?.from) || !inBd(body?.to)) return json(400, { error: 'invalid_input' });
    from = body.from;
    to = body.to;
  } catch {
    return json(400, { error: 'invalid_input' });
  }

  const res = await fetch('https://api.heigit.org/openrouteservice/v2/directions/driving-car/geojson', {
    method: 'POST',
    headers: { Authorization: ors, 'Content-Type': 'application/json' },
    body: JSON.stringify({ coordinates: [[from.lng, from.lat], [to.lng, to.lat]], radiuses: [5000, 5000] }),
  });
  if (!res.ok) return json(502, { error: 'route_unavailable', detail: `ors_${res.status}` });
  const data = await res.json();
  const f = data?.features?.[0];
  const coords = f?.geometry?.coordinates as [number, number][] | undefined;
  const metres = f?.properties?.summary?.distance as number | undefined;
  const seconds = f?.properties?.summary?.duration as number | undefined;
  if (!coords?.length || !metres) return json(502, { error: 'route_unavailable', detail: 'empty' });
  return json(200, { km: Math.round(metres / 1000), min: seconds ? Math.round(seconds / 60) : null, path: thin(coords).map(([lng, lat]) => [Math.round(lat * 1e5) / 1e5, Math.round(lng * 1e5) / 1e5]) });
});
