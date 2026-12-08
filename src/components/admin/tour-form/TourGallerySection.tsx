"use client";

import React, { useState } from "react";
import { Loader2, Upload } from "lucide-react";
import { uploadImageFile } from "@/lib/client-image-upload";
import { enhanceImageUrl } from "@/lib/image-quality";

interface TourGallerySectionProps {
  images: string[];
  onChange: (nextImages: string[]) => void;
}

export function TourGallerySection({
  images,
  onChange,
}: TourGallerySectionProps) {
  const [newImageUrl, setNewImageUrl] = useState("");
  const [uploadingGallery, setUploadingGallery] = useState(false);

  async function handleGalleryUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploadingGallery(true);
    try {
      const uploaded: string[] = [];
      for (const file of Array.from(files)) {
        const result = await uploadImageFile(file);
        if (result.ok && result.url) {
          uploaded.push(result.url);
        }
      }
      if (uploaded.length > 0) {
        onChange([...images, ...uploaded]);
      }
    } finally {
      setUploadingGallery(false);
      e.target.value = "";
    }
  }

  function handleAddUrl() {
    if (!newImageUrl.trim()) return;
    onChange([...images, enhanceImageUrl(newImageUrl.trim(), 1600, 90)]);
    setNewImageUrl("");
  }

  return (
    <div className="space-y-3">
      <label className="block text-sm font-semibold text-[#606060]">
        Danh sách ảnh tour (Gallery)
      </label>
      <div className="flex flex-wrap gap-3">
        {images.map((imgUrl, idx) => (
          <div
            key={`${imgUrl}-${idx}`}
            className="relative w-24 h-24 rounded-xl overflow-hidden border border-[#E0E0E0] bg-[#F5F6FA]"
          >
            <img
              src={imgUrl}
              alt={`Gallery ${idx + 1}`}
              className="w-full h-full object-cover"
            />
            <button
              type="button"
              aria-label={`Xóa ảnh gallery ${idx + 1}`}
              onClick={() => onChange(images.filter((_, i) => i !== idx))}
              className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/65 text-white text-xs flex items-center justify-center hover:bg-red-600"
            >
              ×
            </button>
          </div>
        ))}
        <label className="w-24 h-24 rounded-xl border-2 border-dashed border-[#D5D5D5] bg-[#F5F6FA] hover:border-[#4880FF] cursor-pointer flex flex-col items-center justify-center text-xs text-[#667479]">
          {uploadingGallery ? (
            <Loader2 className="w-5 h-5 animate-spin text-[#4880FF]" />
          ) : (
            <>
              <Upload className="w-5 h-5 text-[#4880FF] mb-1" />
              <span>Thêm ảnh</span>
            </>
          )}
          <input
            type="file"
            multiple
            accept="image/*"
            onChange={handleGalleryUpload}
            className="hidden"
          />
        </label>
      </div>
      <div className="flex gap-2">
        <input
          type="text"
          value={newImageUrl}
          onChange={(e) => setNewImageUrl(e.target.value)}
          placeholder="Hoặc dán URL ảnh gallery rồi bấm Thêm..."
          className="flex-1 h-10 px-3 rounded-lg border border-[#D5D5D5] bg-[#F5F6FA] text-sm"
        />
        <button
          type="button"
          onClick={handleAddUrl}
          className="px-4 h-10 rounded-lg bg-[#F5F6FA] border border-[#D5D5D5] text-sm font-semibold hover:border-[#4880FF]"
        >
          Thêm URL
        </button>
      </div>
    </div>
  );
}
