'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import dynamic from 'next/dynamic';
import { useLanguage } from '@/context/LanguageContext';
import { resolveMediaUrl, formatFileSize } from '@/lib/mediaStorage';
import { uploadMediaToR2 } from '@/lib/mediaUpload';

const ModelViewer3D = dynamic(
  () => import('@/components/artwork/ModelViewer3D').then((m) => m.ModelViewer3D),
  { ssr: false },
);

import {
  UploadCloud,
  FileCheck,
  X,
  Link as LinkIcon,
  FileText,
  Music,
  Video,
  Box,
  Image as ImageIcon,
  Eye,
  CheckCircle2,
  RefreshCw,
  FolderOpen,
} from 'lucide-react';

export type MediaType = 'image' | 'model3d' | 'audio' | 'video' | 'pdf';

async function compressImageToWebP(
  file: File,
  maxDimension = 1600,
  quality = 0.82,
): Promise<File> {
  if (!file.type.startsWith('image/') || file.type === 'image/svg+xml' || file.type === 'image/gif') {
    return file;
  }

  try {
    let sourceWidth = 0;
    let sourceHeight = 0;
    let drawSource: CanvasImageSource;
    let cleanup: (() => void) | null = null;

    if (typeof createImageBitmap === 'function') {
      const bitmap = await createImageBitmap(file);
      sourceWidth = bitmap.width;
      sourceHeight = bitmap.height;
      drawSource = bitmap;
      cleanup = () => bitmap.close?.();
    } else {
      const imgUrl = URL.createObjectURL(file);
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src = imgUrl;
      });
      sourceWidth = img.naturalWidth || img.width;
      sourceHeight = img.naturalHeight || img.height;
      drawSource = img;
      cleanup = () => URL.revokeObjectURL(imgUrl);
    }

    if (!sourceWidth || !sourceHeight) {
      cleanup?.();
      return file;
    }

    const scale = Math.min(1, maxDimension / Math.max(sourceWidth, sourceHeight));
    const targetWidth = Math.max(1, Math.round(sourceWidth * scale));
    const targetHeight = Math.max(1, Math.round(sourceHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      cleanup?.();
      return file;
    }

    ctx.drawImage(drawSource, 0, 0, targetWidth, targetHeight);
    cleanup?.();

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/webp', quality),
    );

    if (!blob || (blob.size >= file.size && file.type === 'image/webp' && scale === 1)) {
      return file;
    }

    const baseName = file.name.replace(/\.[^/.]+$/, '') || 'artwork-image';
    return new File([blob], `${baseName}.webp`, {
      type: 'image/webp',
      lastModified: Date.now(),
    });
  } catch {
    return file;
  }
}

interface FileUploadDropzoneProps {
  mediaType: MediaType;
  value: string;
  fileName?: string;
  label: string;
  description?: string;
  optional?: boolean;
  compact?: boolean;
  posterUrl?: string;
  presets?: { label: string; url: string }[];
  onChange: (url: string, fileName?: string, sizeBytes?: number) => void;
  onLocalPreviewChange?: (blobUrl: string) => void;
}

export function FileUploadDropzone({
  mediaType,
  value,
  fileName: initialFileName,
  label,
  description,
  optional = true,
  compact = false,
  posterUrl = '',
  presets = [],
  onChange,
  onLocalPreviewChange,
}: FileUploadDropzoneProps) {
  const { locale } = useLanguage();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const localBlobRef = useRef<string | null>(null);

  const [localPreviewUrl, setLocalPreviewUrl] = useState<string>('');
  const [resolvedUrl, setResolvedUrl] = useState<string>('');
  const [fileName, setFileName] = useState<string>(initialFileName || '');
  const [fileSize, setFileSize] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [inputMode, setInputMode] = useState<'upload' | 'url'>('upload');
  const [manualUrl, setManualUrl] = useState('');

  const revokeLocalBlob = useCallback(() => {
    if (localBlobRef.current) {
      URL.revokeObjectURL(localBlobRef.current);
      localBlobRef.current = null;
    }
    setLocalPreviewUrl('');
  }, []);

  // Revoke any active object URL on unmount to prevent memory leaks
  useEffect(() => {
    return () => {
      if (localBlobRef.current) {
        URL.revokeObjectURL(localBlobRef.current);
        localBlobRef.current = null;
      }
    };
  }, []);

  // Resolve remote value when value prop changes
  useEffect(() => {
    let active = true;
    if (value) {
      resolveMediaUrl(value).then((resolved) => {
        if (active) setResolvedUrl(resolved);
      });
      setManualUrl(value);
      setUploadError(null);
    } else {
      setResolvedUrl('');
      if (!localBlobRef.current) {
        setFileName('');
        setFileSize(null);
      }
    }
    return () => {
      active = false;
    };
  }, [value]);

  const acceptConfig: Record<MediaType, { accept: string; icon: any; typeName: string; extensions: string }> = {
    image: {
      accept: 'image/jpeg,image/png,image/webp,image/avif',
      icon: ImageIcon,
      typeName: locale === 'ckb' ? 'وێنەی کوالێتی بەرز' : 'High-Res Image',
      extensions: 'JPG, PNG, WebP',
    },
    model3d: {
      accept: '.glb,.gltf,model/gltf-binary',
      icon: Box,
      typeName: locale === 'ckb' ? 'مۆدێلی ۳D / AR' : '3D Photogrammetry Model',
      extensions: 'GLB, GLTF',
    },
    audio: {
      accept: 'audio/mpeg,audio/wav,audio/mp4,audio/ogg,audio/aac,.mp3,.wav,.m4a,.ogg',
      icon: Music,
      typeName: locale === 'ckb' ? 'دەنگی ڕێبەری مۆزەخانەیی' : 'Audio Narration Guide',
      extensions: 'MP3, WAV, M4A, OGG',
    },
    video: {
      accept: 'video/mp4,video/webm,.mp4,.webm',
      icon: Video,
      typeName: locale === 'ckb' ? 'ڤیدیۆی بەڵگەنامەیی / شیکاری' : 'Video Documentary',
      extensions: 'MP4, WebM',
    },
    pdf: {
      accept: 'application/pdf,.pdf',
      icon: FileText,
      typeName: locale === 'ckb' ? 'تێزی لێکۆڵینەوە و پەیپەری هونەری' : 'Curatorial Monograph PDF',
      extensions: 'PDF Document',
    },
  };

  const currentConfig = acceptConfig[mediaType];
  const IconComponent = currentConfig.icon;

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const rawFile = files[0];
    setIsProcessing(true);
    setUploadProgress(5);
    setUploadError(null);

    // Resize & convert uploaded images to lightweight WebP (~100-250KB) before preview/upload
    const file =
      mediaType === 'image'
        ? await compressImageToWebP(rawFile, 1600, 0.82)
        : rawFile;

    // 1. Immediately create local blob URL for instant zero-latency preview
    if (localBlobRef.current) {
      URL.revokeObjectURL(localBlobRef.current);
    }
    const objectUrl = URL.createObjectURL(file);
    localBlobRef.current = objectUrl;
    setLocalPreviewUrl(objectUrl);
    setFileName(file.name);
    setFileSize(file.size);
    onLocalPreviewChange?.(objectUrl);

    try {
      const folder = mediaType === 'model3d' ? 'models' : mediaType === 'image' ? 'thumbnails' : 'media';
      const uploaded = await uploadMediaToR2(file, {
        folder,
        onProgress: (pct) => setUploadProgress(pct),
      });
      setResolvedUrl(uploaded.publicUrl);
      setUploadProgress(100);
      setUploadError(null);
      onChange(uploaded.publicUrl, file.name, file.size);
    } catch (err: any) {
      console.error('[FileUploadDropzone] R2 upload error:', err);
      const errMsg =
        err?.message ||
        (locale === 'ckb'
          ? 'کێشە لە بارکردنی فایل بۆ کۆگای R2 ڕوویدا. تکایە دووبارە هەوڵبدەرەوە.'
          : 'Failed to upload asset to Cloudflare R2');
      setUploadError(errMsg);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    handleFiles(e.dataTransfer.files);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleClear = () => {
    revokeLocalBlob();
    onLocalPreviewChange?.('');
    setResolvedUrl('');
    setFileName('');
    setFileSize(null);
    setManualUrl('');
    setUploadError(null);
    onChange('', '', 0);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleManualUrlSubmit = (url: string) => {
    setManualUrl(url);
    if (url.trim()) {
      revokeLocalBlob();
      onLocalPreviewChange?.('');
      const extractedName = url.split('/').pop()?.split('?')[0] || 'remote-asset';
      setFileName(extractedName);
      setResolvedUrl(url.trim());
      onChange(url.trim(), extractedName);
    }
  };

  const activePreviewUrl = localPreviewUrl || resolvedUrl || value;
  const hasActiveMedia = Boolean(activePreviewUrl);

  return (
    <div className="flex flex-col gap-3 w-full">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
        <div className="flex items-center gap-2">
          <label className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
            <IconComponent className="w-3.5 h-3.5 text-indigo-600 dark:text-gold" />
            <span>{label}</span>
          </label>
          {optional && (
            <span className="px-2 py-0.5 rounded-full text-[10px] bg-slate-100 dark:bg-white/5 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-white/10 font-mono">
              {locale === 'ckb' ? 'ئارەزوومەندانە' : 'Optional'}
            </span>
          )}
        </div>

        {/* Input Mode Selector (Upload Device vs. Remote URL) */}
        <div className="flex items-center gap-1 p-0.5 rounded-lg bg-black/60 border border-museum-border text-[11px] self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setInputMode('upload')}
            className={`px-2.5 py-1 rounded-md transition-all flex items-center gap-1 font-medium ${
              inputMode === 'upload'
                ? 'bg-gold text-obsidian shadow-sm'
                : 'text-museum-secondary hover:text-parchment'
            }`}
          >
            <FolderOpen className="w-3 h-3" />
            <span>{locale === 'ckb' ? 'ئامێرەکەت' : 'Device File'}</span>
          </button>
          <button
            type="button"
            onClick={() => setInputMode('url')}
            className={`px-2.5 py-1 rounded-md transition-all flex items-center gap-1 font-medium ${
              inputMode === 'url'
                ? 'bg-gold text-obsidian shadow-sm'
                : 'text-museum-secondary hover:text-parchment'
            }`}
          >
            <LinkIcon className="w-3 h-3" />
            <span>{locale === 'ckb' ? 'لینکی ئۆنلاین' : 'Web URL'}</span>
          </button>
        </div>
      </div>

      {description && (
        <p className="text-[11px] text-museum-secondary -mt-1 leading-relaxed">
          {description}
        </p>
      )}

      {/* Hidden Native File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept={currentConfig.accept}
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />

      {/* Mode A: Native File Drag & Drop Area */}
      {inputMode === 'upload' && !hasActiveMedia && (
        <div
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onClick={() => fileInputRef.current?.click()}
          className={`relative group cursor-pointer rounded-2xl border-2 border-dashed p-6 sm:p-8 flex flex-col items-center justify-center text-center transition-all duration-300 ${
            isDragging
              ? 'border-indigo-500 dark:border-gold bg-indigo-50 dark:bg-gold/10 scale-[1.01]'
              : 'border-slate-300 dark:border-white/15 bg-slate-50/90 dark:bg-black/40 hover:border-indigo-400 dark:hover:border-gold/50 hover:bg-slate-100/80 dark:hover:bg-black/60'
          }`}
        >
          <div className="w-12 h-12 rounded-2xl bg-gold/10 border border-gold/30 flex items-center justify-center text-gold mb-3 group-hover:scale-110 transition-transform shadow-inner-gold">
            {isProcessing ? (
              <RefreshCw className="w-5 h-5 animate-spin" />
            ) : (
              <UploadCloud className="w-6 h-6" />
            )}
          </div>

          <h4 className="text-xs font-bold text-slate-900 dark:text-white">
            {locale === 'ckb'
              ? 'فایلەکە ڕابکێشە بۆ ئێرە، یان کلیک بکە بۆ هەڵبژاردن'
              : 'Drag & drop file here, or click to browse device'}
          </h4>

          <span className="text-[10px] text-museum-secondary mt-1 font-mono">
            {currentConfig.typeName} • ({currentConfig.extensions})
          </span>

          <span className="mt-3 px-3 py-1 rounded-full text-[10px] bg-white/5 border border-white/10 text-gold-light group-hover:bg-gold/20 transition-colors">
            {locale === 'ckb' ? 'گەڕان لە مۆبایل یان کۆمپیوتەرەکەت' : 'Browse Local Files'}
          </span>
        </div>
      )}

      {/* Mode B: Manual Web URL Input */}
      {inputMode === 'url' && !hasActiveMedia && (
        <div className="flex flex-col gap-2 p-4 rounded-2xl bg-black/40 border border-museum-border">
          <div className="flex items-center gap-2">
            <input
              type="url"
              value={manualUrl}
              onChange={(e) => setManualUrl(e.target.value)}
              placeholder="https://example.com/asset..."
              className="flex-1 px-3.5 py-2 rounded-xl bg-black/60 border border-museum-border text-xs text-gold font-mono outline-none focus:border-gold"
            />
            <button
              type="button"
              onClick={() => handleManualUrlSubmit(manualUrl)}
              disabled={!manualUrl.trim()}
              className="px-4 py-2 rounded-xl bg-gold text-obsidian font-bold text-xs shadow-gold-glow disabled:opacity-40"
            >
              {locale === 'ckb' ? 'دانان' : 'Apply'}
            </button>
          </div>

          {presets.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 mt-1">
              <span className="text-[10px] text-museum-caption uppercase">
                {locale === 'ckb' ? 'نموونە ئامادەکراوەکان:' : 'Tested Presets:'}
              </span>
              {presets.map((preset, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleManualUrlSubmit(preset.url)}
                  className="px-2.5 py-1 rounded-full text-[10px] font-mono bg-white/5 text-museum-secondary hover:text-gold border border-white/10 hover:border-gold/30 transition-all"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Cloud Upload Error Alert */}
      {uploadError && (
        <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-500/40 text-xs text-rose-700 dark:text-rose-200 flex flex-col gap-1">
          <div className="font-bold flex items-center gap-1.5">
            <span>⚠️</span>
            <span>{locale === 'ckb' ? 'هەڵە لە بارکردنی فایل بۆ R2' : 'Cloudflare R2 Upload Notice'}</span>
          </div>
          <p className="opacity-95 leading-relaxed">{uploadError}</p>
        </div>
      )}

      {/* State: Instant Local Blob Preview & Uploaded Preview Stage */}
      {hasActiveMedia && (
        <div className="flex flex-col gap-3 p-4 rounded-2xl bg-slate-50/90 dark:bg-black/40 border border-indigo-200 dark:border-gold/40 shadow-sm">
          {/* File Meta Header */}
          <div className="flex items-center justify-between gap-3 border-b border-slate-200 dark:border-white/10 pb-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-indigo-500/15 dark:bg-gold/15 text-indigo-600 dark:text-gold border border-indigo-300/40 dark:border-gold/30 flex items-center justify-center shrink-0">
                {isProcessing ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <FileCheck className="w-4 h-4" />
                )}
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-xs font-bold text-slate-900 dark:text-white truncate max-w-[240px] sm:max-w-md">
                  {fileName || activePreviewUrl.split('/').pop()?.split('?')[0] || 'Active Media Asset'}
                </span>
                <span className="text-[10px] text-museum-secondary font-mono flex items-center gap-2">
                  <span>{currentConfig.typeName}</span>
                  {fileSize ? (
                    <>
                      <span>•</span>
                      <span className="text-gold">{formatFileSize(fileSize)}</span>
                    </>
                  ) : null}
                  <span>•</span>
                  {isProcessing ? (
                    <span className="text-amber-500 font-semibold">
                      {locale === 'ckb' ? `بارکردن... ${uploadProgress}%` : `Uploading ${uploadProgress}%`}
                    </span>
                  ) : (
                    <span className="text-emerald-500 flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>{uploadError ? 'Local Preview' : 'Loaded'}</span>
                    </span>
                  )}
                </span>
              </div>
            </div>

            {/* Clear / Replace Buttons */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] text-slate-700 dark:text-parchment transition-colors"
                title="Replace file"
              >
                {locale === 'ckb' ? 'گۆڕین' : 'Replace'}
              </button>
              <button
                type="button"
                onClick={handleClear}
                className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 transition-colors"
                title="Remove file"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {isProcessing && (
            <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-indigo-500 via-amber-400 to-amber-500 transition-all duration-200"
                style={{ width: `${Math.max(8, uploadProgress)}%` }}
              />
            </div>
          )}

          {/* Dynamic Live Media Preview Stage */}
          <div className="w-full rounded-xl overflow-hidden bg-black/80 border border-museum-border/60">
            {/* 1. Image Preview (Instant blob or remote image — never overridden by placeholder) */}
            {mediaType === 'image' && (
              <div
                className={`relative w-full flex items-center justify-center p-2 bg-black/90 overflow-hidden ${
                  compact ? 'h-36 max-h-40' : 'h-[280px] sm:h-[380px] p-3'
                }`}
              >
                <img
                  key={activePreviewUrl}
                  src={activePreviewUrl}
                  alt={fileName || 'Preview'}
                  className="max-w-full max-h-full object-contain p-1.5 mx-auto"
                />
              </div>
            )}

            {/* 2. 3D Model Live Stage */}
            {mediaType === 'model3d' && (
              <div className="w-full">
                <ModelViewer3D
                  key={activePreviewUrl}
                  modelUrl={activePreviewUrl}
                  posterUrl={posterUrl}
                  title={fileName || '3D Inspection Test'}
                  vertices="Live Photogrammetry Mesh"
                  polygons="WebGL / WebXR"
                />
              </div>
            )}

            {/* 3. Audio Narration Player */}
            {mediaType === 'audio' && (
              <div className="p-4 flex flex-col gap-2">
                <span className="text-[10px] text-gold uppercase tracking-wider font-mono">
                  {locale === 'ckb' ? 'تاقیکردنەوەی دەنگ:' : 'Audio Playback Test:'}
                </span>
                <audio
                  key={activePreviewUrl}
                  controls
                  src={activePreviewUrl}
                  className="w-full h-10 accent-gold"
                />
              </div>
            )}

            {/* 4. Video Player */}
            {mediaType === 'video' && (
              <div className="relative aspect-video w-full bg-black">
                <video
                  key={activePreviewUrl}
                  controls
                  src={activePreviewUrl}
                  className="w-full h-full object-contain"
                />
              </div>
            )}

            {/* 5. PDF Research Document */}
            {mediaType === 'pdf' && (
              <div className="p-5 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <FileText className="w-8 h-8 text-gold" />
                  <div>
                    <h5 className="text-xs font-bold text-parchment">
                      {fileName || 'Curatorial-Monograph.pdf'}
                    </h5>
                    <p className="text-[10px] text-museum-secondary">
                      {locale === 'ckb' ? 'بەڵگەنامەی فەرمی ئامادەیە بۆ بینین و داگرتن' : 'Academic monograph ready for inspection'}
                    </p>
                  </div>
                </div>

                <a
                  href={activePreviewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-1.5 rounded-xl bg-gold/15 text-gold hover:bg-gold/25 border border-gold/40 text-xs font-semibold flex items-center gap-1.5 transition-all"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>{locale === 'ckb' ? 'کردنەوەی PDF' : 'Inspect PDF'}</span>
                </a>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
