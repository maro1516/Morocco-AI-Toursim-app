import { ImageEntry, defaultImageRegistry } from '../imageRegistry';
import { supabase } from './supabase';

const STORAGE_KEY = 'morocco_journey_images';

// In-memory cache
let imageCache: ImageEntry[] = [];
let isInitialized = false;
const listeners: ((images: ImageEntry[]) => void)[] = [];

// Initialize from local storage first for fast initial load
const stored = localStorage.getItem(STORAGE_KEY);
if (stored) {
  try {
    imageCache = JSON.parse(stored);
  } catch (e) {
    imageCache = [...defaultImageRegistry];
  }
} else {
  imageCache = [...defaultImageRegistry];
}

const notifyListeners = () => {
  listeners.forEach(listener => listener(imageCache));
};

export const imageService = {
  initialize: async () => {
    if (isInitialized) return;
    isInitialized = true;

    try {
      // Fetch initial data
      const { data, error } = await supabase.from('images').select('*');
      
      if (error) {
        console.error("Error fetching images from Supabase:", error);
        return;
      }

      if (data && data.length > 0) {
        imageCache = data as ImageEntry[];
        localStorage.setItem(STORAGE_KEY, JSON.stringify(imageCache));
        notifyListeners();
      } else {
        // If Supabase is empty, initialize it with default registry
        for (const img of defaultImageRegistry) {
          const { error: insertError } = await supabase.from('images').insert(img);
          if (insertError) console.error(insertError);
        }
      }

      // Set up realtime subscription
      supabase
        .channel('public:images')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'images' }, payload => {
          // Re-fetch all images on any change to keep it simple, or handle specific events
          supabase.from('images').select('*').then(({ data }) => {
            if (data) {
              imageCache = data as ImageEntry[];
              localStorage.setItem(STORAGE_KEY, JSON.stringify(imageCache));
              notifyListeners();
            }
          });
        })
        .subscribe();

    } catch (error) {
      console.error("Error initializing image service:", error);
    }
  },

  subscribe: (listener: (images: ImageEntry[]) => void) => {
    listeners.push(listener);
    listener(imageCache); // Send current state immediately
    return () => {
      const index = listeners.indexOf(listener);
      if (index > -1) listeners.splice(index, 1);
    };
  },

  getImages: (): ImageEntry[] => {
    return imageCache;
  },

  saveImages: async (images: ImageEntry[]) => {
    imageCache = images;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(images));
    notifyListeners();
    
    // Sync to Supabase
    for (const img of images) {
      try {
        await supabase.from('images').upsert(img);
      } catch (error) {
        console.error("Error saving image to Supabase:", error);
      }
    }
  },

  addImage: async (image: Omit<ImageEntry, 'id'>) => {
    const newImage = { ...image, id: `img-${Date.now()}` };
    imageCache = [...imageCache, newImage];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(imageCache));
    notifyListeners();

    try {
      await supabase.from('images').insert(newImage);
    } catch (error) {
      console.error("Error adding image to Supabase:", error);
    }
    return newImage;
  },

  updateImage: async (id: string, updates: Partial<ImageEntry>) => {
    const index = imageCache.findIndex(img => img.id === id);
    if (index !== -1) {
      const updatedImage = { ...imageCache[index], ...updates };
      imageCache = [
        ...imageCache.slice(0, index),
        updatedImage,
        ...imageCache.slice(index + 1)
      ];
      localStorage.setItem(STORAGE_KEY, JSON.stringify(imageCache));
      notifyListeners();

      try {
        await supabase.from('images').update(updates).eq('id', id);
      } catch (error) {
        console.error("Error updating image in Supabase:", error);
      }
    }
  },

  deleteImage: async (id: string) => {
    imageCache = imageCache.filter(img => img.id !== id);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(imageCache));
    notifyListeners();

    try {
      await supabase.from('images').delete().eq('id', id);
    } catch (error) {
      console.error("Error deleting image from Supabase:", error);
    }
  },

  getImageUrl: (id: string): string => {
    const img = imageCache.find(i => i.id === id);
    return img?.currentUrl || img?.defaultUrl || '';
  }
};
