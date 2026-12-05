"use client";

import { useRef, useState } from "react";
import {
  FileText,
  Film,
  Image as ImageIcon,
  Loader2,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import type { AttachmentCategory } from "@/db/schema";
import { toast } from "sonner";
import { ATTACHMENT_CATEGORY_META } from "@/lib/constants";
import { compressClinicalImage } from "@/lib/image-compress";
import { ClinicalImageViewer } from "@/components/ClinicalImageViewer";

export interface AttachmentItem {
  id: string;
  category: AttachmentCategory;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  url: string;
}

interface MediaUploadSectionProps {
  category: AttachmentCategory;
  patientId?: string;
  hospitalId: string;
  attachments: AttachmentItem[];
  pendingFiles: File[];
  onAddPendingFiles: (category: AttachmentCategory, files: File[]) => void;
  onRemovePendingFile: (category: AttachmentCategory, index: number) => void;
  onUploaded: (attachment: AttachmentItem) => void;
  onDeleted: (attachmentId: string) => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function uploadFileWithProgress(
  params: {
    uploadUrl: string;
    uploadType: "put" | "cloudinary_form";
    formFields?: Record<string, string>;
    file: File;
  },
  onProgress: (percent: number) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && evt.total > 0) {
        onProgress(Math.round((evt.loaded / evt.total) * 100));
      }
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress(100);
        resolve();
      } else {
        reject(new Error(`Upload failed (HTTP ${xhr.status})`));
      }
    };
    xhr.onerror = () => reject(new Error("Network error during upload"));

    if (params.uploadType === "cloudinary_form" && params.formFields) {
      xhr.open("POST", params.uploadUrl, true);
      const formData = new FormData();
      for (const [k, v] of Object.entries(params.formFields)) {
        formData.append(k, v);
      }
      formData.append("file", params.file);
      xhr.send(formData);
    } else {
      xhr.open("PUT", params.uploadUrl, true);
      xhr.setRequestHeader(
        "Content-Type",
        params.file.type || "application/octet-stream"
      );
      xhr.send(params.file);
    }
  });
}

export function MediaUploadSection({
  category,
  patientId,
  hospitalId,
  attachments,
  pendingFiles,
  onAddPendingFiles,
  onRemovePendingFile,
  onUploaded,
  onDeleted,
}: MediaUploadSectionProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [progress, setProgress] = useState<number>(0);
  const [savingsNote, setSavingsNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);

  const meta = ATTACHMENT_CATEGORY_META[category];
  const imageAttachments = attachments.filter((a) =>
    a.mimeType.startsWith("image/")
  );

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(e.target.files || []);
    e.target.value = "";
    if (selected.length === 0) return;

    setError(null);
    setSavingsNote(null);

    // Compress clinical images in browser before queuing or uploading
    setUploading(true);
    setUploadStatus("Optimizing images...");
    setProgress(0);

    let totalOriginal = 0;
    let totalFinal = 0;
    let compressedCount = 0;
    const processedFiles: File[] = [];

    for (const rawFile of selected) {
      const res = await compressClinicalImage(rawFile);
      processedFiles.push(res.file);
      totalOriginal += res.originalBytes;
      totalFinal += res.finalBytes;
      if (res.compressed) compressedCount += 1;
    }

    if (compressedCount > 0 && totalOriginal > totalFinal) {
      const pct = Math.round(((totalOriginal - totalFinal) / totalOriginal) * 100);
      setSavingsNote(
        `Optimized ${compressedCount} image${compressedCount > 1 ? "s" : ""}: ${formatBytes(totalOriginal)} → ${formatBytes(totalFinal)} (${pct}% saved)`
      );
    }

    // If creating a new patient (not yet saved), queue optimized files to upload right after save
    if (!patientId) {
      onAddPendingFiles(category, processedFiles);
      setUploading(false);
      setUploadStatus(null);
      return;
    }

    try {
      for (let i = 0; i < processedFiles.length; i++) {
        const file = processedFiles[i];
        setUploadStatus(
          `Uploading ${i + 1}/${processedFiles.length}: ${file.name}`
        );
        setProgress(0);

        const initRes = await fetch(
          `/api/hospitals/${hospitalId}/patients/${patientId}/attachments`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              category,
              fileName: file.name,
              mimeType: file.type || "application/octet-stream",
              sizeBytes: file.size,
            }),
          }
        );
        const initData = await initRes.json();
        if (!initRes.ok) {
          throw new Error(
            initData.error || `Failed to prepare upload for ${file.name}`
          );
        }

        await uploadFileWithProgress(
          {
            uploadUrl: initData.uploadUrl,
            uploadType: initData.uploadType || "put",
            formFields: initData.formFields,
            file,
          },
          setProgress
        );
        onUploaded(initData.attachment);
      }
      toast.success(
        `Uploaded ${processedFiles.length} file${processedFiles.length > 1 ? "s" : ""}`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Upload failed";
      setError(msg);
      toast.error(msg);
    } finally {
      setUploading(false);
      setUploadStatus(null);
      setProgress(0);
    }
  }

  async function handleDelete(att: AttachmentItem) {
    if (!patientId) return;
    if (!confirm(`Remove "${att.fileName}"?`)) return;
    const res = await fetch(
      `/api/hospitals/${hospitalId}/patients/${patientId}/attachments?attachmentId=${encodeURIComponent(att.id)}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      onDeleted(att.id);
      toast.success(`Removed "${att.fileName}"`);
    }
  }

  return (
    <div className="mt-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <p className="text-xs text-slate-600">{meta.helper}</p>
        <div>
          <input
            ref={inputRef}
            type="file"
            multiple
            accept={meta.accept}
            onChange={handleFileSelect}
            className="hidden"
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 hover:border-[#16325c] hover:text-[#16325c] text-xs font-semibold text-slate-700 transition cursor-pointer disabled:opacity-60"
          >
            {uploading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" /> Working...
              </>
            ) : (
              <>
                <Upload className="w-3.5 h-3.5" /> Add Files
              </>
            )}
          </button>
        </div>
      </div>

      {/* Live Upload Progress Bar */}
      {uploading && uploadStatus && (
        <div className="space-y-1.5 bg-white border border-sky-200 rounded-lg p-2.5">
          <div className="flex items-center justify-between text-xs text-[#16325c] font-medium">
            <span className="truncate">{uploadStatus}</span>
            <span>{progress}%</span>
          </div>
          <div className="w-full h-1.5 bg-sky-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#16325c] transition-all duration-150"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      {savingsNote && (
        <div className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-1.5">
          {savingsNote}
        </div>
      )}

      {error && (
        <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
          {error}
        </div>
      )}

      {/* Pending files (queued on New Patient form) */}
      {pendingFiles.length > 0 && (
        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-amber-700">
            Queued to upload on save ({pendingFiles.length})
          </div>
          <div className="flex flex-wrap gap-2">
            {pendingFiles.map((file, idx) => (
              <div
                key={`${file.name}-${idx}`}
                className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900"
              >
                <span className="max-w-[180px] truncate font-medium">
                  {file.name}
                </span>
                <span className="text-[11px] text-amber-700">
                  ({formatBytes(file.size)})
                </span>
                <button
                  type="button"
                  onClick={() => onRemovePendingFile(category, idx)}
                  className="hover:text-red-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Uploaded attachments */}
      {attachments.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {attachments.map((att) => {
            const isImage = att.mimeType.startsWith("image/");
            const isVideo = att.mimeType.startsWith("video/");
            return (
              <div
                key={att.id}
                className="bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col"
              >
                {isImage ? (
                  <button
                    type="button"
                    onClick={() => {
                      const idx = imageAttachments.findIndex(
                        (img) => img.id === att.id
                      );
                      setViewerIndex(idx >= 0 ? idx : 0);
                    }}
                    className="h-36 w-full bg-slate-100 overflow-hidden cursor-zoom-in"
                    title="Open in Orthopedic X-Ray Viewer (Zoom / Pan / Contrast)"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={att.url}
                      alt={att.fileName}
                      className="w-full h-full object-cover hover:scale-105 transition"
                    />
                  </button>
                ) : isVideo ? (
                  <div className="h-36 w-full bg-black flex items-center justify-center">
                    <video
                      src={att.url}
                      controls
                      preload="metadata"
                      className="max-h-36 w-full"
                    />
                  </div>
                ) : (
                  <a
                    href={att.url}
                    target="_blank"
                    rel="noreferrer"
                    className="h-24 w-full bg-slate-50 flex flex-col items-center justify-center gap-1 text-[#16325c] hover:bg-sky-50 transition"
                  >
                    <FileText className="w-7 h-7" />
                    <span className="text-xs font-semibold">Open PDF / File</span>
                  </a>
                )}

                <div className="px-2.5 py-2 flex items-center justify-between gap-2 border-t border-slate-100">
                  <div className="min-w-0 flex items-center gap-1.5">
                    {isImage ? (
                      <ImageIcon className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                    ) : isVideo ? (
                      <Film className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                    ) : (
                      <FileText className="w-3.5 h-3.5 text-red-600 shrink-0" />
                    )}
                    <div className="truncate">
                      <a
                        href={att.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs font-medium text-slate-800 hover:underline block truncate"
                      >
                        {att.fileName}
                      </a>
                      <span className="text-[10px] text-slate-400">
                        {formatBytes(att.sizeBytes)}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(att)}
                    className="p-1 rounded text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer shrink-0"
                    title="Delete file"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Orthopedic PACS-style Image Viewer */}
      {viewerIndex !== null && imageAttachments.length > 0 && (
        <ClinicalImageViewer
          images={imageAttachments.map((img) => ({
            id: img.id,
            url: img.url,
            fileName: img.fileName,
          }))}
          initialIndex={viewerIndex}
          onClose={() => setViewerIndex(null)}
        />
      )}
    </div>
  );
}
