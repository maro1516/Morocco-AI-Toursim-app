import { ImageEntry, defaultImageRegistry } from '../imageRegistry';
import { db } from './firebase';
import { collection, doc, setDoc, deleteDoc, onSnapshot, getDocs } from 'firebase/firestore';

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
  initialize: () => {
    if (isInitialized) return;
    isInitialized = true;

    // Listen to Firestore
    onSnapshot(collection(db, 'images'), (snapshot) => {
      if (!snapshot.empty) {
        const firestoreImages = snapshot.docs.map(doc => doc.data() as ImageEntry);
        imageCache = firestoreImages;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(imageCache));
        notifyListeners();
      } else {
        // If Firestore is empty, initialize it with default registry
        defaultImageRegistry.forEach(img => {
          setDoc(doc(db, 'images', img.id), img).catch(console.error);
        });
      }
    }, (error) => {
      console.error("Error listening to images:", error);
    });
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
    
    // Sync to Firestore
    for (const img of images) {
      try {
        await setDoc(doc(db, 'images', img.id), img);
      } catch (error) {
        console.error("Error saving image to Firestore:", error);
      }
    }
  },

  addImage: async (image: Omit<ImageEntry, 'id'>) => {
    const newImage = { ...image, id: `img-${Date.now()}` };
    imageCache = [...imageCache, newImage];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(imageCache));
    notifyListeners();

    try {
      await setDoc(doc(db, 'images', newImage.id), newImage);
    } catch (error) {
      console.error("Error adding image to Firestore:", error);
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
        await setDoc(doc(db, 'images', id), updatedImage, { merge: true });
      } catch (error) {
        console.error("Error updating image in Firestore:", error);
      }
    }
  },

  deleteImage: async (id: string) => {
    imageCache = imageCache.filter(img => img.id !== id);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(imageCache));
    notifyListeners();

    try {
      await deleteDoc(doc(db, 'images', id));
    } catch (error) {
      console.error("Error deleting image from Firestore:", error);
    }
  },

  getImageUrl: (id: string): string => {
    const img = imageCache.find(i => i.id === id);
    return img?.currentUrl || img?.defaultUrl || '';
  }
};
