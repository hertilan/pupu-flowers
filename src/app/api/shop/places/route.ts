import { NextRequest } from 'next/server';
import { json } from '@/lib/flowers/http';
import { getSectorsForDistrict, RWANDA_DISTRICTS } from '@/lib/rwanda-locations';

const LOCAL_RWANDA_PLACES = Array.from(new Set([
  'Kimironko Market, Kigali',
  'Kigali Heights, Kimihurura, Kigali',
  'Kigali Convention Centre, Kimihurura, Kigali',
  'Kisimenti, Remera, Kigali',
  'Amahoro Stadium, Remera, Kigali',
  'Kigali International Airport, Kanombe',
  'Kacyiru, Gasabo, Kigali',
  'Nyarutarama, Gasabo, Kigali',
  'Gishushu, Gasabo, Kigali',
  'Gisozi, Gasabo, Kigali',
  'Kicukiro Centre, Kigali',
  'Nyamirambo, Nyarugenge, Kigali',
  'CHUK, Nyarugenge, Kigali',
  'King Faisal Hospital, Kacyiru, Kigali',
  ...RWANDA_DISTRICTS.flatMap(d => getSectorsForDistrict(d).map(s => `${s}, ${d}`)),
]));

type NominatimItem = {
  display_name?: string;
};

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get('q')?.trim() || '';
  const localMatches = LOCAL_RWANDA_PLACES.filter(p => !q || p.toLowerCase().includes(q.toLowerCase())).slice(0, 6);

  if (q.length < 3) {
    return json({ places: localMatches });
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2500);
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=rw&limit=6&q=${encodeURIComponent(q)}`;
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'PupuFlowers/1.0 (https://pupuflowers.com)',
        'Accept-Language': 'en',
      },
      signal: controller.signal,
      next: { revalidate: 300 },
    });
    clearTimeout(timeout);

    if (!res.ok) return json({ places: localMatches });
    const data = (await res.json()) as NominatimItem[];
    const remotePlaces = data
      .map(item => (item.display_name || '').replace(/,\s*Rwanda$/i, '').trim())
      .filter(Boolean);

    const merged = Array.from(new Set([...remotePlaces, ...localMatches])).slice(0, 8);
    return json({ places: merged });
  } catch {
    return json({ places: localMatches });
  }
}
