export interface ImageEntry {
  id: string;
  label: string;
  defaultUrl: string;
  currentUrl?: string;
  group: string;
}

export const defaultImageRegistry: ImageEntry[] = [
  { id: 'hero-1', label: 'Sahara Gold', defaultUrl: 'https://images.unsplash.com/photo-1489493887464-4574dc826cc0?auto=format&fit=crop&q=80&w=2000', group: 'Hero Images' },
  { id: 'hero-2', label: 'Marrakech Red', defaultUrl: 'https://images.unsplash.com/photo-1553603227-2366aae8e140?auto=format&fit=crop&q=80&w=2000', group: 'Hero Images' },
  { id: 'hero-3', label: 'The Blue Pearl', defaultUrl: 'https://images.unsplash.com/photo-1552862800-4b476008ab55?auto=format&fit=crop&q=80&w=2000', group: 'Hero Images' },
  { id: 'hero-4', label: 'Atlantic Breeze', defaultUrl: 'https://images.unsplash.com/photo-1534008897995-28e67a051ee2?auto=format&fit=crop&q=80&w=2000', group: 'Hero Images' },
  
  { id: 'city-1', label: 'Marrakech', defaultUrl: 'https://images.unsplash.com/photo-1553603227-2366aae8e140?auto=format&fit=crop&q=80&w=800', group: 'Cities' },
  { id: 'city-2', label: 'Fès', defaultUrl: 'https://images.unsplash.com/photo-1583038676239-16068d7118ca?auto=format&fit=crop&q=80&w=800', group: 'Cities' },
  { id: 'city-3', label: 'Chefchaouen', defaultUrl: 'https://images.unsplash.com/photo-1552862800-4b476008ab55?auto=format&fit=crop&q=80&w=800', group: 'Cities' },
  
  { id: 'place-1', label: 'La Mamounia Tea', defaultUrl: 'https://images.unsplash.com/photo-1576092768241-dec231879fc3?auto=format&fit=crop&q=80&w=600', group: 'City Places' },
  { id: 'place-2', label: 'Hot Air Balloon Flight', defaultUrl: 'https://images.unsplash.com/photo-1530841377377-3ff06c0ca713?auto=format&fit=crop&q=80&w=600', group: 'City Places' },
  
  { id: 'stall-1', label: 'Atlas Rugs', defaultUrl: 'https://images.unsplash.com/photo-1600166898405-da9535204843?auto=format&fit=crop&q=80&w=800', group: 'Market Stalls' },
  { id: 'stall-2', label: 'Medina Spices', defaultUrl: 'https://images.unsplash.com/photo-1596040033229-a9821ebd058d?auto=format&fit=crop&q=80&w=800', group: 'Market Stalls' },
  
  { id: 'product-1', label: 'Berber Wool Rug', defaultUrl: 'https://images.unsplash.com/photo-1600166898405-da9535204843?auto=format&fit=crop&q=80&w=600', group: 'Market Products' },
  { id: 'product-2', label: 'Saffron Threads', defaultUrl: 'https://images.unsplash.com/photo-1596040033229-a9821ebd058d?auto=format&fit=crop&q=80&w=600', group: 'Market Products' },
  
  { id: 'riad-1', label: 'Riad Yasmine', defaultUrl: 'https://images.unsplash.com/photo-1510252118317-06399121a7df?auto=format&fit=crop&q=80&w=1000', group: 'Riads' },
  
  { id: 'trek-1', label: 'Merzouga Dunes', defaultUrl: 'https://images.unsplash.com/photo-1489493887464-4574dc826cc0?auto=format&fit=crop&q=80&w=800', group: 'Sahara Treks' },
  
  { id: 'event-1', label: 'Gnaoua Festival', defaultUrl: 'https://images.unsplash.com/photo-1511192336575-5a79af67a629?auto=format&fit=crop&q=80&w=800', group: 'Cultural Events' },
  
  { id: 'food-1', label: 'Traditional Tagine', defaultUrl: 'https://images.unsplash.com/photo-1541518763669-27fef04b14ea?auto=format&fit=crop&q=80&w=800', group: 'Food Experiences' },
];
