'use client';

import React, { useRef, useState } from 'react';
import { Image as ImageIcon, Loader2, Trash2, UploadCloud } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { apiClient } from '@/lib/api';
import { getErrorMessage } from '@/lib/get-error-message';
import { alertActions } from '@/store/useAlertStore';
import { cn } from '@/lib/utils';
import { BRANCH_PHOTO_PRESETS, getSafeExternalUrl } from '@/components/admin/views/Branches/types';

interface BranchPhotoFieldProps {
  value: string;
  onChange: (nextUrl: string) => void;
  id?: string;
}

export default function BranchPhotoField({
  value,
  onChange,
  id = 'branch-photo-url',
}: BranchPhotoFieldProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const previewUrl = getSafeExternalUrl(value);

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    if (!allowed.includes(file.type)) {
      setUploadError('Format file harus JPG, PNG, WebP, atau GIF.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setUploadError('Ukuran foto maksimal 5 MB.');
      return;
    }

    setUploadError(null);
    setUploading(true);
    try {
      const response = await apiClient.admin.branches.uploadPhoto(file);
      const uploadedUrl = response.data?.url;
      if (uploadedUrl) {
        onChange(uploadedUrl);
        alertActions.success('Foto diunggah', 'Foto tampilan depan cabang siap disimpan.');
      }
    } catch (err) {
      setUploadError(getErrorMessage(err, 'Gagal mengunggah foto cabang.'));
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Label htmlFor={id}>Foto Tampilan Depan Cabang</Label>
        <div className="flex items-center gap-1.5">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            onChange={(e) => void handleFileChange(e)}
            className="hidden"
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            className="h-8 rounded-lg border-chart-2/40 text-xs font-semibold text-chart-2 hover:bg-chart-2/10"
          >
            {uploading ? (
              <Loader2 className="mr-1.5 size-3.5 animate-spin" />
            ) : (
              <UploadCloud className="mr-1.5 size-3.5" />
            )}
            {uploading ? 'Mengunggah...' : 'Upload dari Folder'}
          </Button>
          {value && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => onChange('')}
              title="Hapus foto"
              aria-label="Hapus foto cabang"
              className="size-8 rounded-lg text-destructive hover:bg-destructive/10 hover:text-destructive"
            >
              <Trash2 className="size-3.5" />
            </Button>
          )}
        </div>
      </div>

      {/* Preview */}
      {previewUrl ? (
        <div className="relative h-32 overflow-hidden rounded-xl border border-border bg-muted">
          <img
            src={previewUrl}
            alt="Preview tampilan depan cabang"
            className="size-full object-cover"
          />
        </div>
      ) : (
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          className="flex h-24 w-full flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-chart-2/40 bg-chart-2/5 text-xs text-muted-foreground transition-colors hover:border-chart-2 hover:bg-chart-2/10 hover:text-chart-2"
        >
          <UploadCloud className="size-5" />
          <span>Klik untuk memilih foto dari folder (JPG/PNG/WebP, maks. 5 MB)</span>
        </button>
      )}

      {uploadError && (
        <p className="text-[11px] font-medium text-destructive">{uploadError}</p>
      )}

      {/* URL Input fallback */}
      <div className="space-y-1">
        <Input
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Atau tempel URL foto: https://... atau /images/branch-modern.jpg"
          className="text-xs"
        />
      </div>

      {/* Quick Presets */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
          <ImageIcon className="size-3" /> Preset cepat:
        </span>
        {BRANCH_PHOTO_PRESETS.map((preset) => (
          <button
            key={preset.url}
            type="button"
            onClick={() => onChange(preset.url)}
            className={cn(
              'rounded-md border px-2 py-1 text-[11px] font-medium transition-colors',
              value === preset.url
                ? 'border-chart-2 bg-chart-2/15 text-chart-2'
                : 'border-border bg-muted/40 text-muted-foreground hover:text-foreground'
            )}
          >
            {preset.label}
          </button>
        ))}
      </div>
    </div>
  );
}
