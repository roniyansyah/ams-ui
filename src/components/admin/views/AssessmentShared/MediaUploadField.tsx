'use client';

import React, { useRef, useState } from 'react';
import { FolderOpen, Image as ImageIcon, Loader2, Upload, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { apiService } from '@/lib/api';
import { getErrorMessage } from '@/lib/get-error-message';
import { alertActions } from '@/store/useAlertStore';
import type { ContextMediaType } from './types';

interface MediaUploadFieldProps {
  label?: string;
  value: string;
  onChange: (url: string) => void;
  mediaType?: ContextMediaType;
  accept?: string;
  folder?: string;
}

interface MediaAssetLite {
  id: number;
  original_name: string;
  mime_type?: string;
  url?: string;
  view_url?: string;
  size_bytes?: number;
}

export function MediaUploadField({
  label = 'URL Media',
  value,
  onChange,
  mediaType = 'image',
  accept = 'image/*,audio/*,video/*',
  folder = 'assessment',
}: MediaUploadFieldProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [assets, setAssets] = useState<MediaAssetLite[]>([]);
  const [isLoadingAssets, setIsLoadingAssets] = useState(false);
  const [previewFailed, setPreviewFailed] = useState(false);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) {
      alertActions.error('Ukuran file maksimal 20 MB.');
      e.target.value = '';
      return;
    }
    setIsUploading(true);
    try {
      const res = await apiService.admin.mediaLibrary.upload(file, { folder });
      const uploadedUrl = res?.data?.url || res?.data?.view_url || '';
      if (uploadedUrl) {
        setPreviewFailed(false);
        onChange(uploadedUrl);
        alertActions.success(`Media "${file.name}" berhasil diunggah.`);
      } else {
        alertActions.error('Upload berhasil, tetapi URL media tidak ditemukan.');
      }
    } catch (err) {
      alertActions.error(getErrorMessage(err, 'Gagal mengunggah media.'));
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  };

  const openLibrary = async () => {
    setIsPickerOpen(true);
    setIsLoadingAssets(true);
    try {
      const res = await apiService.admin.mediaLibrary.list();
      setAssets(Array.isArray(res?.data) ? res.data : []);
    } catch {
      setAssets([]);
    } finally {
      setIsLoadingAssets(false);
    }
  };

  const isSafePreviewUrl =
    Boolean(value) && (value.startsWith('/') || /^https?:\/\//i.test(value));

  return (
    <div className="space-y-2">
      <Label className="text-xs font-semibold text-foreground">{label}</Label>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Input
            value={value}
            onChange={(e) => {
              setPreviewFailed(false);
              onChange(e.target.value);
            }}
            placeholder="https://... atau unggah file ke Media Library"
            className="h-9 pr-8 text-sm"
          />
          {value && (
            <button
              type="button"
              onClick={() => {
                setPreviewFailed(false);
                onChange('');
              }}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              aria-label="Hapus URL media"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept={accept}
            className="hidden"
            onChange={(e) => void handleUpload(e)}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isUploading}
            onClick={() => fileRef.current?.click()}
            className="h-9 gap-1.5 whitespace-nowrap"
          >
            {isUploading ? <Loader2 className="size-3.5 animate-spin" /> : <Upload className="size-3.5" />}
            Upload Media
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void openLibrary()}
            className="h-9 gap-1.5 whitespace-nowrap"
          >
            <FolderOpen className="size-3.5" />
            Library
          </Button>
        </div>
      </div>

      {isSafePreviewUrl && (
        <div className="overflow-hidden rounded-lg border border-border bg-muted/20 p-2">
          {mediaType === 'audio' ? (
            <audio src={value} controls className="w-full" />
          ) : mediaType === 'video' ? (
            <video src={value} controls className="max-h-48 w-full rounded bg-black/80" />
          ) : previewFailed ? (
            <div className="flex items-center gap-2 rounded bg-muted px-3 py-4 text-xs text-muted-foreground">
              <ImageIcon className="size-4 shrink-0" />
              Pratinjau gambar tidak dapat dimuat. Pastikan URL valid.
            </div>
          ) : (
            <img
              src={value}
              alt="Pratinjau media"
              referrerPolicy="no-referrer"
              onError={() => setPreviewFailed(true)}
              className="max-h-44 w-auto rounded object-contain"
            />
          )}
        </div>
      )}

      <Dialog open={isPickerOpen} onOpenChange={setIsPickerOpen}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Pilih dari Media Library</DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Klik salah satu aset yang sudah diunggah untuk digunakan kembali.
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-[340px] overflow-y-auto">
            {isLoadingAssets ? (
              <div className="flex items-center justify-center py-10 text-xs text-muted-foreground">
                <Loader2 className="mr-2 size-4 animate-spin" />
                Memuat aset media...
              </div>
            ) : assets.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border p-8 text-center text-xs text-muted-foreground">
                Belum ada file di Media Library. Gunakan tombol Upload Media untuk menambahkan aset pertama.
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {assets.map((asset) => {
                  const assetUrl = asset.url || asset.view_url || '';
                  const isImage = (asset.mime_type || '').startsWith('image/');
                  return (
                    <button
                      key={asset.id}
                      type="button"
                      onClick={() => {
                        setPreviewFailed(false);
                        onChange(assetUrl);
                        setIsPickerOpen(false);
                      }}
                      className="flex flex-col overflow-hidden rounded-lg border border-border bg-card text-left transition-colors hover:border-chart-2"
                    >
                      <div className="flex h-24 items-center justify-center bg-muted/40">
                        {isImage && assetUrl ? (
                          <img
                            src={assetUrl}
                            alt={asset.original_name}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <ImageIcon className="size-6 text-muted-foreground" />
                        )}
                      </div>
                      <p className="truncate px-2 py-1.5 text-[11px] font-medium text-foreground">
                        {asset.original_name}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
