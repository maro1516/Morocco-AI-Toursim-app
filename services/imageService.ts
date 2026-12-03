import { ImageEntry, defaultImageRegistry } from '../imageRegistry';

const STORAGE_KEY = 'morocco_journey_images';

// In-memory cache
let imageCache: ImageEntry[] = [];
let isInitialized = false;
const listeners: ((images: ImageEntry[]) => void)[] = [];

// Initialize from local storage first for fast initial load
try {
  const stored = localStorage.getItem(STORAGE_KEY);
  imageCache = stored ? JSON.parse(stored) : [...defaultImageRegistry];
} catch {
  imageCache = [...defaultImageRegistry]; // storage blocked or corrupt
}

const persist = (images: ImageEntry[]) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(images));
  } catch {
    /* storage unavailable: keep in memory only */
  }
};

const notifyListeners = () => {
  listeners.forEach(listener => listener(imageCache));
};

export const imageService = {
  initialize: async () => {
    if (isInitialized) return;
    isInitialized = true;

    notifyListeners();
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
    persist(images);
    notifyListeners();
  },

  addImage: async (image: Omit<ImageEntry, 'id'>) => {
    const newImage = { ...image, id: `img-${Date.now()}` };
    imageCache = [...imageCache, newImage];
    persist(imageCache);
    notifyListeners();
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
      persist(imageCache);
      notifyListeners();
    }
  },

  deleteImage: async (id: string) => {
    imageCache = imageCache.filter(img => img.id !== id);
    persist(imageCache);
    notifyListeners();
  },

  getImageUrl: (id: string): string => {
    const img = imageCache.find(i => i.id === id);
    return img?.currentUrl || img?.defaultUrl || '';
  }
};
