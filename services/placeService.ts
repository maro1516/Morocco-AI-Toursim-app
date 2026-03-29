
import { Place, City } from "../types";
import { aiApiService } from "./apiService";

export async function fetchCityPlaces(cityName: string): Promise<Place[]> {
  try {
    const places = await aiApiService.fetchCityPlaces(cityName);
    return places.map((p: any, index: number) => ({
      ...p,
      id: `dynamic-${cityName}-${index}`
    }));
  } catch (error) {
    console.error("Error fetching dynamic places:", error);
    return [];
  }
}

export async function fetchCityDetails(cityName: string): Promise<Partial<City>> {
  try {
    return await aiApiService.fetchCityDetails(cityName);
  } catch (error) {
    console.error("Error fetching dynamic city details:", error);
    return {};
  }
}

export async function searchCities(query: string): Promise<Partial<City>[]> {
  try {
    const cities = await aiApiService.searchCities(query);
    return cities.map((c: any) => ({
      ...c,
      id: `search-${c.name.toLowerCase().replace(/\s+/g, '-')}`,
      highlights: c.highlights || [],
      tags: c.tags || []
    }));
  } catch (error) {
    console.error("Error searching cities:", error);
    return [];
  }
}
