"use client";

import React, { useEffect, useRef, useState } from "react";
import { ImagePlus, Loader2, UserCircle, X } from "lucide-react";
import { uploadImageFile } from "@/lib/client-image-upload";
import { enhanceImageUrl } from "@/lib/image-quality";

interface ClientAvatarUploaderProps {
  value: string;
  onChange: (url: string) => void;
}

export function ClientAvatarUploader({
  value,
  onChange,
}: ClientAvatarUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [previewError, setPreviewError] = useState(false);

  useEffect(() => {
    setPreviewError(false);
  }, [value]);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setError("");
    setUploading(true);
    try {
      const result = await uploadImageFile(file);
      if (!result.ok || !result.url) {
        setError(result.message || "Tải ảnh thất bại");
        return;
      }
      onChange(result.url);
    } catch {
      setError("Không thể kết nối máy chủ tải ảnh");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="space-y-2">
      <label
        htmlFor="account-avatar-url"
        className="block text-[13px] font-semibold text-ink"
      >
        Ảnh đại diện
      </label>

      <div className="flex flex-col sm:flex-row items-start gap-4">
        <div className="relative w-28 h-28 rounded-2xl border-2 border-dashed border-client-border bg-client-soft/50 overflow-hidden shrink-0">
          <button
            type="button"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
            aria-label="Chọn ảnh đại diện để tải lên"
            className="w-full h-full flex flex-col items-center justify-center hover:bg-client-soft transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-client-primary/40"
          >
            {uploading ? (
              <Loader2 className="w-6 h-6 text-client-primary animate-spin" />
            ) : value && !previewError ? (
              <img
                src={enhanceImageUrl(value, 320, 88)}
                alt="Ảnh đại diện hiện tại"
                onError={() => setPreviewError(true)}
                className="w-full h-full object-cover"
              />
            ) : value && previewError ? (
              <div className="flex flex-col items-center text-client-primary px-2 text-center">
                <UserCircle className="w-8 h-8 mb-1 opacity-70" />
                <span className="text-[11px] font-medium">
                  Ảnh lỗi, đổi ảnh
                </span>
              </div>
            ) : (
              <div className="flex flex-col items-center text-client-primary px-2 text-center">
                <ImagePlus className="w-6 h-6 mb-1" />
                <span className="text-[11px] font-semibold">Tải ảnh lên</span>
              </div>
            )}
          </button>

          {value && !uploading && (
            <button
              type="button"
              onClick={() => onChange("")}
              aria-label="Xóa ảnh đại diện"
              title="Xóa ảnh đại diện"
              className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/65 text-white flex items-center justify-center hover:bg-status-danger transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex-1 w-full space-y-2">
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={uploading}
              onClick={() => inputRef.current?.click()}
              className="px-3.5 h-[38px] rounded-[8px] border border-client-primary text-client-primary hover:bg-client-primary hover:text-white text-[13px] font-semibold inline-flex items-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-client-primary/40 disabled:opacity-60"
            >
              <ImagePlus className="w-4 h-4" />
              <span>{uploading ? "Đang tải..." : "Chọn ảnh từ máy"}</span>
            </button>
          </div>
          <input
            id="account-avatar-url"
            type="url"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onBlur={() => {
              if (value.trim()) {
                onChange(enhanceImageUrl(value, 1600, 90));
              }
            }}
            placeholder="Hoặc dán URL ảnh (https://...)"
            className="w-full h-[42px] px-3.5 rounded-[8px] border border-strong bg-white text-[13px] text-ink placeholder:text-ink-muted focus:outline-none focus:border-client-primary focus-visible:ring-2 focus-visible:ring-client-primary/40"
          />
          <p className="text-[12px] text-ink-muted tabular-nums">
            Hỗ trợ PNG, JPG, WebP (tối đa 10MB).
          </p>
          {error && (
            <p
              role="alert"
              className="text-[12px] text-status-danger font-medium"
            >
              {error}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
