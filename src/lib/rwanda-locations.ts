import data from '@/lib/rwanda-districts-sectors.json';

export const RWANDA_DISTRICTS: string[] = data.districts;

export const RWANDA_SECTORS_BY_DISTRICT: Record<string, string[]> =
  data.sectorsByDistrict;

export function getSectorsForDistrict(district: string): string[] {
  if (!district) return [];
  return RWANDA_SECTORS_BY_DISTRICT[district] ?? [];
}
