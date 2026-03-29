import { ImageEntry, defaultImageRegistry } from '../imageRegistry';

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

    // In a real Django setup, we would fetch from /api/images
    // For now, we rely on localStorage as the source of truth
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
    localStorage.setItem(STORAGE_KEY, JSON.stringify(images));
    notifyListeners();
  },

  addImage: async (image: Omit<ImageEntry, 'id'>) => {
    const newImage = { ...image, id: `img-${Date.now()}` };
    imageCache = [...imageCache, newImage];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(imageCache));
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
      localStorage.setItem(STORAGE_KEY, JSON.stringify(imageCache));
      notifyListeners();
    }
  },

  deleteImage: async (id: string) => {
    imageCache = imageCache.filter(img => img.id !== id);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(imageCache));
    notifyListeners();
  },

  getImageUrl: (id: string): string => {
    const img = imageCache.find(i => i.id === id);
    return img?.currentUrl || img?.defaultUrl || '';
  }
};
