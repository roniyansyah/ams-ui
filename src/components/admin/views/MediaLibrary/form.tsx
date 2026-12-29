'use client';

import { useEffect, useState } from 'react';
import {
  FileText,
  FileUp,
  FolderOpen,
  Link2,
  Loader2,
  X,
  CheckCircle2,
  FileSpreadsheet,
  Presentation,
  Video,
  Music,
  Image as ImageIcon,
  Archive,
  Clock,
  Download,
  EyeOff,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { apiClient } from '@/lib/api';
import { alertActions } from '@/store/useAlertStore';
import { getErrorMessage } from '@/lib/get-error-message';
import { useSalesStore } from '@/store/useSalesStore';
import type { MediaAsset } from '@/types/sales';
import { formatBytes } from '@/lib/media';

export interface MediaLibraryFormProps {
  onSuccess?: (asset: MediaAsset) => void;
  onCancel?: () => void;
  initialProgramId?: number | string;
  initialFolder?: string;
  editingAsset?: MediaAsset | null;
  topics?: Array<{ id: number; name: string; code?: string }>;
  className?: string;
}

const COMMON_FOLDERS = [
  'materials',
  'documents',
  'curriculum',
  'slides',
  'videos',
  'audio',
  'links',
];

const MEDIA_TYPES = [
  { value: 'pdf', label: 'Document PDF' },
  { value: 'video_embed', label: 'Video / Embedded Player' },
  { value: 'audio', label: 'Audio Pembelajaran' },
  { value: 'external_link', label: 'External Link / URL' },
  { value: 'document', label: 'Dokumen Office / Lainnya' },
];

export function MediaLibraryForm({
  onSuccess,
  onCancel,
  initialProgramId,
  initialFolder = 'materials',
  editingAsset = null,
  topics: propTopics,
  className = '',
}: MediaLibraryFormProps) {
  const { adminPrograms } = useSalesStore();
  const isEditing = Boolean(editingAsset);

  const [mode, setMode] = useState<'upload' | 'link'>(
    editingAsset?.storage_disk === 'external' || editingAsset?.media_type === 'external_link' || editingAsset?.media_type === 'video_embed'
      ? 'link'
      : 'upload'
  );
  const [topics, setTopics] = useState<Array<{ id: number; name: string; code?: string }>>(propTopics ?? []);

  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState(editingAsset?.title || editingAsset?.original_name || '');
  const [mediaType, setMediaType] = useState(editingAsset?.media_type || 'pdf');
  const [sourceUrl, setSourceUrl] = useState(editingAsset?.source_url || editingAsset?.view_url || '');
  const [estimatedMinutes, setEstimatedMinutes] = useState<string>(
    editingAsset?.estimated_seconds ? String(Math.round(editingAsset.estimated_seconds / 60)) : '10'
  );
  const [learningTopicId, setLearningTopicId] = useState<string>(
    editingAsset?.learning_topic_id ? String(editingAsset.learning_topic_id) : ''
  );
  const [isDownloadable, setIsDownloadable] = useState<boolean>(
    editingAsset?.is_downloadable !== undefined ? Boolean(editingAsset.is_downloadable) : true
  );
  const [programId, setProgramId] = useState<string>(
    editingAsset?.program_id !== undefined && editingAsset?.program_id !== null
      ? String(editingAsset.program_id)
      : initialProgramId !== undefined && initialProgramId !== null
        ? String(initialProgramId)
        : ''
  );
  const [folder, setFolder] = useState(editingAsset?.folder || initialFolder);
  const [reason, setReason] = useState('Mengunggah materi pembelajaran baru ke Media Library');
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  useEffect(() => {
    if (propTopics && propTopics.length > 0) {
      setTopics(propTopics);
      return;
    }
    apiClient.learning.topics
      .list()
      .then((res) => setTopics(res?.data ?? []))
      .catch(() => setTopics([]));
  }, [propTopics]);

  const handleFileSelect = (nextFile: File) => {
    setFile(nextFile);
    if (!title.trim()) {
      setTitle(nextFile.name.replace(/\.[^.]+$/, ''));
    }
    const ext = nextFile.name.split('.').pop()?.toLowerCase() || '';
    if (['mp4', 'webm', 'mov', 'mkv'].includes(ext)) setMediaType('video_embed');
    else if (['mp3', 'wav', 'm4a', 'ogg'].includes(ext)) setMediaType('audio');
    else if (ext === 'pdf') setMediaType('pdf');
    else setMediaType('document');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const estimatedSeconds = Math.max(0, Math.round((Number(estimatedMinutes) || 0) * 60));

    if (isEditing && editingAsset) {
      setUploading(true);
      try {
        const res = await apiClient.admin.mediaLibrary.update(editingAsset.id, {
          title: title.trim() || editingAsset.original_name,
          media_type: mediaType,
          source_url: sourceUrl.trim() || undefined,
          learning_topic_id: learningTopicId ? Number(learningTopicId) : null,
          program_id: programId ? Number(programId) : null,
          folder: folder.trim() || 'materials',
          estimated_seconds: estimatedSeconds,
          is_downloadable: isDownloadable,
        });
        alertActions.success('Metadata Diperbarui', 'Informasi aset media berhasil disimpan.');
        onSuccess?.(res.data);
      } catch (err) {
        alertActions.error('Gagal Memperbarui', getErrorMessage(err, 'Metadata media tidak dapat disimpan.'));
      } finally {
        setUploading(false);
      }
      return;
    }

    if (mode === 'link') {
      if (!title.trim() || !sourceUrl.trim()) {
        alertActions.error('Data belum lengkap', 'Judul dan URL sumber wajib diisi.');
        return;
      }
      setUploading(true);
      try {
        const res = await apiClient.admin.mediaLibrary.addLink({
          title: title.trim(),
          media_type: mediaType === 'pdf' ? 'external_link' : mediaType,
          source_url: sourceUrl.trim(),
          estimated_seconds: estimatedSeconds,
          learning_topic_id: learningTopicId ? Number(learningTopicId) : null,
          program_id: programId ? Number(programId) : null,
          folder: folder.trim() || 'links',
          is_downloadable: isDownloadable,
        });
        alertActions.success('Tautan Ditambahkan', `${title.trim()} siap digunakan di Program.`);
        onSuccess?.(res.data);
      } catch (err) {
        alertActions.error('Gagal Menambahkan Tautan', getErrorMessage(err, 'URL media tidak dapat disimpan.'));
      } finally {
        setUploading(false);
      }
      return;
    }

    if (!file) {
      alertActions.error('Berkas diperlukan', 'Silakan pilih berkas yang ingin diunggah.');
      return;
    }
    setUploading(true);
    setUploadProgress(0);
    try {
      const response = await apiClient.admin.mediaLibrary.upload(
        file,
        {
          title: title.trim() || file.name,
          media_type: mediaType,
          learning_topic_id: learningTopicId ? Number(learningTopicId) : null,
          estimated_seconds: estimatedSeconds,
          is_downloadable: isDownloadable,
          program_id: programId ? Number(programId) : undefined,
          folder: folder.trim() || 'materials',
          reason: reason.trim() || 'Mengunggah berkas media pembelajaran',
        },
        (percent) => setUploadProgress(percent)
      );
      if (!response.data) throw new Error('Respons upload tidak mengembalikan data media.');
      alertActions.success('Unggah Berhasil', `${title.trim() || file.name} berhasil disimpan.`);
      onSuccess?.(response.data);
      setFile(null);
      setUploadProgress(null);
    } catch (err) {
      alertActions.error('Gagal Mengunggah Berkas', getErrorMessage(err, 'Berkas gagal disimpan.'));
    } finally {
      setUploading(false);
    }
  };

  const getFileIcon = (fileName: string) => {
    const ext = fileName.split('.').pop()?.toLowerCase() || '';
    if (['mp4', 'webm', 'mov', 'mkv'].includes(ext)) return <Video className="size-7 text-chart-3" />;
    if (['mp3', 'wav', 'm4a', 'ogg'].includes(ext)) return <Music className="size-7 text-chart-4" />;
    if (['png', 'jpg', 'jpeg', 'webp', 'svg', 'gif'].includes(ext)) return <ImageIcon className="size-7 text-chart-2" />;
    if (ext === 'pdf') return <FileText className="size-7 text-destructive" />;
    if (['xlsx', 'xls', 'csv'].includes(ext)) return <FileSpreadsheet className="size-7 text-chart-2" />;
    if (['pptx', 'ppt'].includes(ext)) return <Presentation className="size-7 text-chart-4" />;
    if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext)) return <Archive className="size-7 text-chart-5" />;
    return <FileText className="size-7 text-chart-2" />;
  };

  return (
    <form
      onSubmit={handleSubmit}
      className={`relative rounded-xl border border-border bg-card p-5 sm:p-6 ${className}`}
    >
      <div className="flex items-center justify-between gap-3 border-b border-border pb-4">
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-lg bg-chart-2/15 text-chart-2 shrink-0">
            {mode === 'link' && !isEditing ? <Link2 className="size-5" /> : <FileUp className="size-5" />}
          </div>
          <div>
            <h3 className="text-base font-bold text-foreground">
              {isEditing ? 'Edit Metadata Media' : 'Tambah Aset Media Library'}
            </h3>
            <p className="text-xs text-muted-foreground">
              System-Defined Component · siap ditampilkan di sisi Siswa setelah enroll.
            </p>
          </div>
        </div>
        <Badge variant="outline" className="hidden sm:inline-flex text-[11px] border-chart-2/30 bg-chart-2/10 text-chart-2">
          System → Student
        </Badge>
      </div>

      {/* Source Mode Switch (only on create) */}
      {!isEditing && (
        <div className="mt-4 grid grid-cols-2 gap-1 rounded-lg border border-border bg-muted p-1">
          <button
            type="button"
            onClick={() => setMode('upload')}
            className={`flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-medium transition ${
              mode === 'upload'
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <FileUp className="size-3.5" /> Unggah File Lokal
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('link');
              if (mediaType === 'pdf' || mediaType === 'document') setMediaType('video_embed');
            }}
            className={`flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-medium transition ${
              mode === 'link'
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Link2 className="size-3.5" /> Video Embed / Tautan URL
          </button>
        </div>
      )}

      <div className="mt-4 space-y-4">
        {/* Title + Media Type */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="space-y-1.5 sm:col-span-2">
            <label className="text-xs font-semibold text-foreground">
              Title / Nama Materi <span className="text-destructive">*</span>
            </label>
            <Input
              placeholder="Contoh: Modul Aljabar Linear & Matriks"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={uploading}
              required
              className="h-9 text-xs"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground">Tipe Media</label>
            <select
              aria-label="Pilih tipe media"
              value={mediaType}
              onChange={(e) => setMediaType(e.target.value)}
              disabled={uploading}
              className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs text-foreground"
            >
              {MEDIA_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* File upload zone OR External URL */}
        {!isEditing && mode === 'upload' && (
          <div>
            {file ? (
              <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted p-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-border bg-background">
                    {getFileIcon(file.name)}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-foreground truncate">{file.name}</p>
                    <p className="text-[11px] text-muted-foreground tabular-nums">{formatBytes(file.size)}</p>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setFile(null)}
                  disabled={uploading}
                  className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive"
                >
                  <X className="size-4" />
                </Button>
              </div>
            ) : (
              <div
                onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
                onDragLeave={(e) => { e.preventDefault(); setIsDragOver(false); }}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragOver(false);
                  if (e.dataTransfer.files?.[0]) handleFileSelect(e.dataTransfer.files[0]);
                }}
                className={`flex min-h-28 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-5 text-center transition ${
                  isDragOver
                    ? 'border-chart-2 bg-chart-2/10'
                    : 'border-border bg-muted/60 hover:border-chart-2/60'
                }`}
              >
                <label htmlFor="media-library-form-input" className="cursor-pointer flex flex-col items-center w-full">
                  <FileUp className="size-6 text-chart-2 mb-1.5" />
                  <p className="text-xs font-semibold text-foreground">
                    Klik untuk memilih berkas atau tarik ke area ini
                  </p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    PDF, MP4/WebM, MP3, Office, Gambar, ZIP (maks. 100 MB)
                  </p>
                </label>
                <input
                  id="media-library-form-input"
                  type="file"
                  disabled={uploading}
                  className="sr-only"
                  onChange={(e) => {
                    if (e.target.files?.[0]) handleFileSelect(e.target.files[0]);
                  }}
                />
              </div>
            )}
          </div>
        )}

        {(mode === 'link' || (isEditing && editingAsset?.storage_disk === 'external')) && (
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground">
              Source URL (YouTube / Vimeo / PDF / External Link) <span className="text-destructive">*</span>
            </label>
            <Input
              type="url"
              placeholder="https://www.youtube.com/watch?v=... atau https://..."
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              disabled={uploading}
              required={mode === 'link'}
              className="h-9 text-xs font-mono"
            />
          </div>
        )}

        {/* Duration + Learning Topic */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
              <Clock className="size-3.5 text-chart-2" /> Estimasi Durasi (Menit)
            </label>
            <Input
              type="number"
              min={0}
              placeholder="Contoh: 15"
              value={estimatedMinutes}
              onChange={(e) => setEstimatedMinutes(e.target.value)}
              disabled={uploading}
              className="h-9 text-xs tabular-nums"
            />
            <p className="text-[10px] text-muted-foreground">
              Digunakan untuk kalkulasi total jam belajar (learning hours) siswa.
            </p>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground">Learning Topic (Menu Material)</label>
            <select
              aria-label="Pilih Learning Topic"
              value={learningTopicId}
              onChange={(e) => setLearningTopicId(e.target.value)}
              disabled={uploading}
              className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs text-foreground"
            >
              <option value="">-- Belum ditentukan --</option>
              {topics.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Program + Folder */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
              <FolderOpen className="size-3.5 text-chart-2" /> Kaitkan ke Program (Opsional)
            </label>
            <select
              aria-label="Kaitkan ke Program"
              value={programId}
              onChange={(e) => setProgramId(e.target.value)}
              disabled={uploading}
              className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs text-foreground"
            >
              <option value="">Aset Global (Semua Program)</option>
              {adminPrograms.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground">Folder</label>
            <Input
              placeholder="materials"
              value={folder}
              onChange={(e) => setFolder(e.target.value)}
              disabled={uploading}
              className="h-9 text-xs"
            />
            <div className="flex flex-wrap gap-1">
              {COMMON_FOLDERS.map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFolder(f)}
                  className={`rounded px-2 py-0.5 text-[10px] font-medium transition ${
                    folder === f
                      ? 'bg-chart-2 text-white'
                      : 'border border-border bg-muted text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Downloadable Toggle */}
        <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/60 p-3">
          <div className="flex items-start gap-2.5">
            {isDownloadable ? (
              <Download className="size-4 text-chart-2 mt-0.5 shrink-0" />
            ) : (
              <EyeOff className="size-4 text-chart-4 mt-0.5 shrink-0" />
            )}
            <div>
              <p className="text-xs font-semibold text-foreground">
                {isDownloadable ? 'Downloadable (Siswa boleh mengunduh)' : 'View Only (Hanya lihat di aplikasi)'}
              </p>
              <p className="text-[11px] text-muted-foreground">
                Matikan jika materi bersifat eksklusif agar tidak mudah disebarluaskan.
              </p>
            </div>
          </div>
          <Switch checked={isDownloadable} onCheckedChange={setIsDownloadable} />
        </div>

        {/* Audit reason for file upload */}
        {!isEditing && mode === 'upload' && (
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground">Catatan Audit</label>
            <Input
              placeholder="Contoh: Modul revisi semester genap"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              disabled={uploading}
              className="h-9 text-xs"
            />
          </div>
        )}

        {uploading && uploadProgress !== null && (
          <div className="rounded-lg border border-chart-2/30 bg-chart-2/10 p-3 space-y-1.5">
            <div className="flex items-center justify-between text-xs font-semibold text-chart-2">
              <span className="flex items-center gap-1.5">
                <Loader2 className="size-3.5 animate-spin" /> Mengunggah berkas...
              </span>
              <span className="tabular-nums">{uploadProgress}%</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
              <div className="h-full bg-chart-2 transition-all" style={{ width: `${uploadProgress}%` }} />
            </div>
          </div>
        )}
      </div>

      <div className="mt-5 flex flex-col-reverse sm:flex-row justify-end gap-2 border-t border-border pt-4">
        {onCancel && (
          <Button type="button" variant="outline" size="sm" onClick={onCancel} disabled={uploading}>
            Batal
          </Button>
        )}
        <Button
          type="submit"
          size="sm"
          disabled={uploading || (!isEditing && mode === 'upload' && !file)}
          className="gap-1.5 bg-chart-2 text-white hover:bg-chart-2/90"
        >
          {uploading ? <Loader2 className="size-3.5 animate-spin" /> : <CheckCircle2 className="size-3.5" />}
          {isEditing ? 'Simpan Perubahan' : mode === 'link' ? 'Simpan Tautan Media' : 'Unggah Media'}
        </Button>
      </div>
    </form>
  );
}

export default MediaLibraryForm;
