import { HousingEstate } from '../types';
import { apiFetch } from './api';
import { normalizeBangkaEstates } from './estateData';

type EstateListResponse = {
  data?: unknown;
  meta?: {
    pages?: unknown;
  };
};

function getPageCount(payload: unknown): number {
  if (typeof payload !== 'object' || payload === null || !('meta' in payload)) return 1;
  const meta = (payload as EstateListResponse).meta;
  const pages = Number(meta?.pages);
  return Number.isInteger(pages) && pages > 0 ? pages : 1;
}

export async function fetchBangkaEstates(filters: URLSearchParams): Promise<HousingEstate[]> {
  const params = new URLSearchParams(filters);
  params.set('region', 'bangka');
  params.set('limit', '100');
  params.set('page', '1');

  const firstPage = await apiFetch<unknown>(`/homefinder-api/estates?${params.toString()}`);
  const estates = normalizeBangkaEstates(firstPage);
  const pages = getPageCount(firstPage);

  for (let page = 2; page <= pages; page += 1) {
    params.set('page', String(page));
    const payload = await apiFetch<unknown>(`/homefinder-api/estates?${params.toString()}`);
    estates.push(...normalizeBangkaEstates(payload));
  }

  return [...new Map(estates.map((estate) => [estate.id, estate])).values()];
}
