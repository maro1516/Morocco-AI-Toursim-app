import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Save, Image as ImageIcon, Plus, Trash2, Upload, Loader2 } from 'lucide-react';
import { ImageEntry } from '../imageRegistry';
import { imageService } from '../services/imageService';
import { User } from '../types';
import { ConfirmModal } from './atoms/ConfirmModal';
import { supabase } from '../services/supabase';

const ROLE_GROUP_ACCESS: Record<string, string[]> = {
  admin: ['Hero Images', 'Cities', 'City Places', 'Market Stalls', 'Market Products', 'Riads', 'Sahara Treks', 'Cultural Events', 'Food Experiences'],
  artisan: ['Market Stalls', 'Market Products'],
  hotel_manager: ['Riads'],
  trip_planner: ['Hero Images', 'Cities', 'City Places', 'Sahara Treks', 'Cultural Events', 'Food Experiences'],
  agency_manager: ['Hero Images', 'Cities', 'City Places', 'Sahara Treks', 'Cultural Events', 'Food Experiences', 'Riads'],
  travel_manager: ['Cities', 'City Places', 'Riads', 'Sahara Treks'],
  finance_manager: [],
  employee: [],
  user: []
};

export function ImageEditor({ user }: { user?: User | null }) {
  const [images, setImages] = useState<ImageEntry[]>([]);
  const [editedImages, setEditedImages] = useState<Record<string, string>>({});
  const [activeTab, setActiveTab] = useState<string>('');
  const [isAdding, setIsAdding] = useState(false);
  const [newImage, setNewImage] = useState<Partial<ImageEntry>>({ label: '', defaultUrl: '' });
  const [imageToDelete, setImageToDelete] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const unsubscribe = imageService.subscribe((loadedImages) => {
      setImages(loadedImages);
    });
    return () => unsubscribe();
  }, []);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, imageId?: string) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsUploading(true);
      if (imageId) {
        setUploadingId(imageId);
      }

      const fileExt = file.name.split('.').pop();
      const fileName = `${Date.now()}_${Math.random().toString(36).substring(7)}.${fileExt}`;
      const filePath = `images/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('public')
        .upload(filePath, file);

      if (uploadError) {
        throw uploadError;
      }

      const { data } = supabase.storage.from('public').getPublicUrl(filePath);
      const downloadUrl = data.publicUrl;

      if (imageId) {
        handleUrlChange(imageId, downloadUrl);
      } else {
        setNewImage(prev => ({ ...prev, defaultUrl: downloadUrl }));
      }
    } catch (error) {
      console.error("Error uploading image:", error);
    } finally {
      setIsUploading(false);
      setUploadingId(null);
      if (e.target) {
        e.target.value = '';
      }
    }
  };

  const availableGroups = useMemo(() => {
    const allGroups = Array.from(new Set(images.map(img => img.group))) as string[];
    if (!user) return [];
    if (user.role === 'admin') return allGroups;
    const allowed = ROLE_GROUP_ACCESS[user.role] || [];
    return allGroups.filter(g => allowed.includes(g));
  }, [images, user]);

  useEffect(() => {
    if (availableGroups.length > 0 && !availableGroups.includes(activeTab)) {
      setActiveTab(availableGroups[0]);
    }
  }, [availableGroups, activeTab]);

  const handleUrlChange = (id: string, url: string) => {
    setEditedImages(prev => ({ ...prev, [id]: url }));
  };

  const handleSaveChanges = async () => {
    for (const [id, url] of Object.entries(editedImages) as [string, string][]) {
      await imageService.updateImage(id, { currentUrl: url });
    }
    setEditedImages({});
  };

  const handleAddImage = async () => {
    if (newImage.label && newImage.defaultUrl) {
      await imageService.addImage({
        label: newImage.label,
        defaultUrl: newImage.defaultUrl,
        group: activeTab,
      });
      setIsAdding(false);
      setNewImage({ label: '', defaultUrl: '' });
    }
  };

  const handleDeleteImage = (id: string) => {
    setImageToDelete(id);
  };

  const confirmDeleteImage = async () => {
    if (imageToDelete) {
      await imageService.deleteImage(imageToDelete);
      setImageToDelete(null);
    }
  };

  const hasChanges = Object.keys(editedImages).length > 0;

  if (!user || availableGroups.length === 0) {
    return (
      <div className="text-center py-12 bg-white rounded-xl border border-slate-200 border-dashed">
        <ImageIcon className="w-12 h-12 text-slate-300 mx-auto mb-4" />
        <h3 className="text-lg font-medium text-slate-900 mb-1">No Access</h3>
        <p className="text-slate-500">You do not have permission to edit images.</p>
      </div>
    );
  }

  const currentImages = images.filter(img => img.group === activeTab);

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 mb-1">Image Management</h2>
          <p className="text-slate-500 text-sm">Update images across the application. Changes will refresh the page.</p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={() => setIsAdding(true)}
            className="flex items-center gap-2 bg-white border border-slate-200 text-slate-700 px-5 py-2.5 rounded-xl font-medium hover:bg-slate-50 transition-colors shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Add Image
          </button>
          <button
            onClick={handleSaveChanges}
            disabled={!hasChanges}
            className="flex items-center gap-2 bg-slate-900 text-white px-5 py-2.5 rounded-xl font-medium hover:bg-slate-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
          >
            <Save className="w-4 h-4" />
            Save Changes
          </button>
        </div>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-2 hide-scrollbar">
        {availableGroups.map((group) => (
          <button
            key={group}
            onClick={() => setActiveTab(group)}
            className={`px-4 py-2 rounded-xl text-sm font-medium whitespace-nowrap transition-colors ${
              activeTab === group
                ? 'bg-[#C8A25A] text-white shadow-sm'
                : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
            }`}
          >
            {group}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {isAdding && (
          <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100 flex flex-col gap-4">
            <div className="flex items-center gap-2 text-slate-700">
              <ImageIcon className="w-4 h-4 text-slate-400" />
              <h3 className="font-semibold">Add New Image</h3>
            </div>
            
            <div className="w-full h-48 bg-slate-100 rounded-xl overflow-hidden relative">
              {newImage.defaultUrl ? (
                <img
                  src={newImage.defaultUrl}
                  alt="Preview"
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = `https://picsum.photos/seed/new/800/600`;
                  }}
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-slate-300">
                  <ImageIcon className="w-8 h-8" />
                </div>
              )}
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">
                  Label
                </label>
                <input
                  type="text"
                  value={newImage.label}
                  onChange={(e) => setNewImage({ ...newImage, label: e.target.value })}
                  className="w-full px-4 py-2 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-[#C8A25A] focus:border-[#C8A25A] outline-none transition-all text-slate-600"
                  placeholder="e.g. Sunset in Sahara"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">
                  Image URL or Upload
                </label>
                <div className="flex gap-2">
                  <input
                    type="url"
                    value={newImage.defaultUrl}
                    onChange={(e) => setNewImage({ ...newImage, defaultUrl: e.target.value })}
                    className="flex-1 px-4 py-2 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-[#C8A25A] focus:border-[#C8A25A] outline-none transition-all text-slate-600"
                    placeholder="https://example.com/image.jpg"
                  />
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    id="upload-new-image"
                    onChange={(e) => handleFileUpload(e)}
                  />
                  <label
                    htmlFor="upload-new-image"
                    className="flex items-center justify-center px-4 bg-slate-100 text-slate-600 rounded-xl hover:bg-slate-200 transition-colors cursor-pointer"
                    title="Upload Image"
                  >
                    {isUploading && !uploadingId ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Upload className="w-4 h-4" />
                    )}
                  </label>
                </div>
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  onClick={handleAddImage}
                  disabled={!newImage.label || !newImage.defaultUrl}
                  className="flex-1 bg-slate-900 text-white px-4 py-2 rounded-xl text-sm font-bold hover:bg-slate-800 transition-colors disabled:opacity-50"
                >
                  Add
                </button>
                <button
                  onClick={() => {
                    setIsAdding(false);
                    setNewImage({ label: '', defaultUrl: '' });
                  }}
                  className="flex-1 bg-slate-100 text-slate-600 px-4 py-2 rounded-xl text-sm font-bold hover:bg-slate-200 transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}

        {currentImages.map((img) => {
          const currentInputUrl = editedImages[img.id] !== undefined ? editedImages[img.id] : (img.currentUrl || img.defaultUrl);
          
          return (
            <div key={img.id} className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100 flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-slate-700">
                  <ImageIcon className="w-4 h-4 text-slate-400" />
                  <h3 className="font-semibold">{img.label}</h3>
                </div>
                <button
                  onClick={() => handleDeleteImage(img.id)}
                  className="p-1.5 text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition-colors"
                  title="Delete image"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              
              <div className="w-full h-48 bg-slate-100 rounded-xl overflow-hidden relative">
                {currentInputUrl ? (
                  <img
                    src={currentInputUrl}
                    alt={img.label}
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = `https://picsum.photos/seed/${img.id}/800/600`;
                    }}
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-slate-300">
                    <ImageIcon className="w-8 h-8" />
                  </div>
                )}
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">
                  Image URL or Upload
                </label>
                <div className="flex gap-2">
                  <input
                    type="url"
                    value={currentInputUrl}
                    onChange={(e) => handleUrlChange(img.id, e.target.value)}
                    className="flex-1 px-4 py-2.5 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-[#C8A25A] focus:border-[#C8A25A] outline-none transition-all text-slate-600"
                    placeholder="https://example.com/image.jpg"
                  />
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    id={`upload-image-${img.id}`}
                    onChange={(e) => handleFileUpload(e, img.id)}
                  />
                  <label
                    htmlFor={`upload-image-${img.id}`}
                    className="flex items-center justify-center px-4 bg-slate-100 text-slate-600 rounded-xl hover:bg-slate-200 transition-colors cursor-pointer"
                    title="Upload Image"
                  >
                    {isUploading && uploadingId === img.id ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Upload className="w-4 h-4" />
                    )}
                  </label>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      
      {currentImages.length === 0 && !isAdding && (
        <div className="text-center py-12 bg-white rounded-xl border border-slate-200 border-dashed">
          <ImageIcon className="w-12 h-12 text-slate-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-slate-900 mb-1">No images in this category</h3>
          <p className="text-slate-500">There are currently no images available to edit in this group.</p>
        </div>
      )}

      <ConfirmModal
        isOpen={!!imageToDelete}
        title="Delete Image"
        message="Are you sure you want to delete this image? This action cannot be undone."
        confirmLabel="Delete"
        onConfirm={confirmDeleteImage}
        onCancel={() => setImageToDelete(null)}
      />
    </div>
  );
}
