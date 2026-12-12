"use client";

import dynamic from "next/dynamic";
import { useRef, useState, type ReactNode } from "react";
import {
  FileText,
  Film,
  Image as ImageIcon,
  Loader2,
  Paperclip,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import type { AttachmentCategory, StorageProvider } from "@/db/schema";
import { toast } from "sonner";
import { ATTACHMENT_CATEGORY_META } from "@/lib/constants";
import { compressClinicalImage } from "@/lib/image-compress";
import { ConfirmDialog } from "@/components/ConfirmDialog";

const ClinicalImageViewer = dynamic(
  () =>
    import("@/components/ClinicalImageViewer").then(
      (mod) => mod.ClinicalImageViewer
    ),
  { ssr: false }
);

export interface AttachmentItem {
  id: string;
  category: AttachmentCategory;
  storageProvider?: StorageProvider;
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
  pendingFiles?: File[];
  onAddPendingFiles?: (category: AttachmentCategory, files: File[]) => void;
  onRemovePendingFile?: (category: AttachmentCategory, index: number) => void;
  onUploaded: (attachment: AttachmentItem) => void;
  onDeleted: (attachmentId: string) => void;
  /**
   * "block" (default): standalone drop zone with helper text.
   * "row": one checklist line with a title, an optional status control and
   * a compact Attach button; files show underneath. The whole row accepts
   * drag & drop and paste.
   */
  variant?: "block" | "row";
  title?: ReactNode;
  hint?: ReactNode;
  control?: ReactNode;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function uploadFileWithProgress(
  params: {
    uploadUrl: string;
    uploadType: "put" | "cloudinary_form" | "google_drive_resumable";
    formFields?: Record<string, string>;
    file: File;
  },
  onProgress: (percent: number) => void
): Promise<{ driveFileId?: string }> {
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
        let driveFileId: string | undefined;
        if (params.uploadType === "google_drive_resumable" && xhr.responseText) {
          try {
            const parsed = JSON.parse(xhr.responseText);
            if (typeof parsed?.id === "string") {
              driveFileId = parsed.id;
            }
          } catch {
            // Ignore parse errors
          }
        }
        resolve({ driveFileId });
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
  pendingFiles = [],
  onAddPendingFiles,
  onRemovePendingFile,
  onUploaded,
  onDeleted,
  variant = "block",
  title,
  hint,
  control,
}: MediaUploadSectionProps) {
  const isRow = variant === "row";
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [progress, setProgress] = useState<number>(0);
  const [savingsNote, setSavingsNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AttachmentItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const meta = ATTACHMENT_CATEGORY_META[category];
  const imageAttachments = attachments.filter((a) =>
    a.mimeType.startsWith("image/")
  );

  async function processFiles(selected: File[]) {
    if (selected.length === 0 || uploading) return;

    setError(null);
    setSavingsNote(null);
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

    if (!patientId) {
      onAddPendingFiles?.(category, processedFiles);
      setUploading(false);
      setUploadStatus(null);
      return;
    }

    try {
      let driveCount = 0;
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

        const uploadResult = await uploadFileWithProgress(
          {
            uploadUrl: initData.uploadUrl,
            uploadType: initData.uploadType || "put",
            formFields: initData.formFields,
            file,
          },
          setProgress
        );

        if (initData.uploadType === "google_drive_resumable") {
          if (!uploadResult.driveFileId) {
            throw new Error("Google Drive did not return a file ID");
          }
          const finalizeRes = await fetch(
            `/api/hospitals/${hospitalId}/patients/${patientId}/attachments`,
            {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                attachmentId: initData.attachment.id,
                driveFileId: uploadResult.driveFileId,
              }),
            }
          );
          if (!finalizeRes.ok) {
            throw new Error("Failed to finalize Google Drive attachment");
          }
        }

        if (initData.provider === "google_drive") {
          driveCount += 1;
        }
        onUploaded(initData.attachment);
      }
      const plural = processedFiles.length > 1 ? "s" : "";
      toast.success(
        driveCount === processedFiles.length
          ? `Uploaded ${processedFiles.length} file${plural} to Google Drive`
          : `Uploaded ${processedFiles.length} file${plural}`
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

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(e.target.files || []);
    e.target.value = "";
    await processFiles(selected);
  }

  function handleDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(false);
    const dropped = Array.from(e.dataTransfer.files || []);
    if (dropped.length > 0) {
      void processFiles(dropped);
    }
  }

  function handlePaste(e: React.ClipboardEvent<HTMLDivElement>) {
    const pasted = Array.from(e.clipboardData.files || []);
    if (pasted.length > 0) {
      e.preventDefault();
      void processFiles(pasted);
    }
  }

  async function confirmDelete() {
    if (!patientId || !deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(
        `/api/hospitals/${hospitalId}/patients/${patientId}/attachments?attachmentId=${encodeURIComponent(deleteTarget.id)}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        onDeleted(deleteTarget.id);
        toast.success(`Removed "${deleteTarget.fileName}"`);
        setDeleteTarget(null);
      } else {
        toast.error("Failed to remove attachment.");
      }
    } finally {
      setDeleting(false);
    }
  }

  const fileInput = (
    <input
      ref={inputRef}
      type="file"
      multiple
      accept={meta.accept}
      onChange={handleFileSelect}
      className="hidden"
    />
  );

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
      onPaste={handlePaste}
      tabIndex={0}
      className={
        isRow
          ? `px-4 py-3 space-y-2.5 transition focus:outline-none focus:ring-2 focus:ring-inset focus:ring-[#16325c]/30 ${
              isDragging ? "bg-sky-50/70" : ""
            }`
          : `mt-2.5 rounded-xl border p-3 space-y-3 transition focus:outline-none focus:ring-2 focus:ring-[#16325c]/30 ${
              isDragging
                ? "border-[#16325c] bg-sky-50/70 border-dashed"
                : "border-slate-200 bg-slate-50/70"
            }`
      }
    >
      {isRow ? (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-sm font-semibold text-slate-800">{title}</div>
            {hint && <div className="text-xs text-slate-500 mt-0.5">{hint}</div>}
            {isDragging && (
              <div className="text-xs font-semibold text-[#16325c] mt-0.5">
                Drop files here to upload...
              </div>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {control}
            {fileInput}
            <button
              type="button"
              disabled={uploading}
              onClick={() => inputRef.current?.click()}
              title={`Attach files (${meta.label})`}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:border-[#16325c] hover:text-[#16325c] text-xs font-semibold text-slate-700 transition cursor-pointer disabled:opacity-60"
            >
              {uploading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Paperclip className="w-3.5 h-3.5" />
              )}
              {attachments.length > 0 ? `${attachments.length} · Add` : "Attach"}
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <p className="text-xs text-slate-600">
            {isDragging ? (
              <span className="font-semibold text-[#16325c]">
                Drop files here to optimize &amp; upload...
              </span>
            ) : (
              <>
                {meta.helper}{" "}
                <span className="text-slate-400 hidden sm:inline">
                  (Drag &amp; drop or paste supported)
                </span>
              </>
            )}
          </p>
          <div>
            {fileInput}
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
      )}

      {/* Live Upload Progress Bar */}
      {uploading && uploadStatus && (
        <div className="space-y-1.5 bg-white border border-sky-200 rounded-lg p-2.5">
          <div className="flex items-center justify-between text-xs text-[#16325c] font-medium">
            <span className="truncate">{uploadStatus}</span>
            <span className="font-mono">{progress}%</span>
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
                className="max-w-full min-w-0 inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900"
              >
                <span className="min-w-0 flex-1 truncate font-medium">
                  {file.name}
                </span>
                <span className="text-[11px] font-mono text-amber-700 whitespace-nowrap shrink-0">
                  ({formatBytes(file.size)})
                </span>
                <button
                  type="button"
                  onClick={() => onRemovePendingFile?.(category, idx)}
                  className="hover:text-red-600 cursor-pointer shrink-0"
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
        <div
          className={
            isRow
              ? "grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2"
              : "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5"
          }
        >
          {attachments.map((att) => {
            const isImage = att.mimeType.startsWith("image/");
            const isVideo = att.mimeType.startsWith("video/");
            return (
              <div
                key={att.id}
                className="bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col hover:border-sky-300 transition"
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
                    className={`${isRow ? "h-24" : "h-36"} w-full bg-slate-100 overflow-hidden cursor-zoom-in`}
                    title="Open in Orthopedic X-Ray Viewer (Zoom / Pan / Contrast)"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={att.url}
                      alt={att.fileName}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover hover:scale-105 transition duration-200"
                    />
                  </button>
                ) : isVideo ? (
                  <div className={`${isRow ? "h-24" : "h-36"} w-full bg-black flex items-center justify-center`}>
                    <video
                      src={att.url}
                      controls
                      preload="metadata"
                      className={`${isRow ? "max-h-24" : "max-h-36"} w-full`}
                    />
                  </div>
                ) : (
                  <a
                    href={att.url}
                    target="_blank"
                    rel="noreferrer"
                    className={`${isRow ? "h-20" : "h-24"} w-full bg-slate-50 flex flex-col items-center justify-center gap-1 text-[#16325c] hover:bg-sky-50 transition`}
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
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-mono text-slate-400">
                          {formatBytes(att.sizeBytes)}
                        </span>
                        {att.storageProvider === "google_drive" && (
                          <span className="text-[9px] font-semibold uppercase tracking-wide px-1.5 py-0.2 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                            Drive
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(att)}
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

      {/* Lazy-loaded Orthopedic PACS-style Image Viewer */}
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

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove clinical attachment?"
        description={
          deleteTarget
            ? `Are you sure you want to permanently remove "${deleteTarget.fileName}"?`
            : ""
        }
        confirmLabel="Remove File"
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
