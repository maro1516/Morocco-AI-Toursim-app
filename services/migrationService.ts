import { POPULAR_CITIES } from '../constants';

export const migrateDataToEnterprise = () => {
  // Enrich existing cities with enterprise-level metadata
  const enrichedCities = POPULAR_CITIES.map(city => ({
    ...city,
    travelPolicy: {
      isPreferredPartner: Math.random() > 0.5,
      negotiatedRate: true,
      carbonFootprint: Math.floor(Math.random() * 500) + 100
    },
    places: city.places?.map(place => ({
      ...place,
      category: place.category === 'Hotel' ? 'Hotel' : 'Restaurant',
      corporateDiscount: Math.floor(Math.random() * 15) + 5
    }))
  }));

  console.log('Migration complete: Data enriched for Travel Management platform.');
  return enrichedCities;
};
