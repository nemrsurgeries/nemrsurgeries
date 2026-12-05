"use client";

const MAX_DIMENSION = 2048;
const QUALITY = 0.84;
const MIN_SIZE_TO_COMPRESS = 250 * 1024; // Skip files already < 250 KB

export interface CompressResult {
  file: File;
  originalBytes: number;
  finalBytes: number;
  compressed: boolean;
}

/**
 * Compresses clinical images (X-rays, lab photos, ECG, Echo) in the browser
 * before uploading to object storage. PDFs, videos, and small images are left untouched.
 */
export async function compressClinicalImage(file: File): Promise<CompressResult> {
  const originalBytes = file.size;

  if (
    !file.type.startsWith("image/") ||
    file.type === "image/gif" ||
    file.type === "image/svg+xml" ||
    file.size < MIN_SIZE_TO_COMPRESS
  ) {
    return { file, originalBytes, finalBytes: originalBytes, compressed: false };
  }

  try {
    const bitmap = await createImageBitmap(file);
    let targetWidth = bitmap.width;
    let targetHeight = bitmap.height;

    if (targetWidth > MAX_DIMENSION || targetHeight > MAX_DIMENSION) {
      const ratio = Math.min(
        MAX_DIMENSION / targetWidth,
        MAX_DIMENSION / targetHeight
      );
      targetWidth = Math.round(targetWidth * ratio);
      targetHeight = Math.round(targetHeight * ratio);
    }

    const canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      bitmap.close();
      return { file, originalBytes, finalBytes: originalBytes, compressed: false };
    }

    ctx.drawImage(bitmap, 0, 0, targetWidth, targetHeight);
    bitmap.close();

    // Try WebP first, fall back to JPEG
    let outputMime = "image/webp";
    let blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, outputMime, QUALITY)
    );
    if (!blob || blob.type !== "image/webp") {
      outputMime = "image/jpeg";
      blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, outputMime, QUALITY)
      );
    }

    if (!blob || blob.size >= originalBytes) {
      return { file, originalBytes, finalBytes: originalBytes, compressed: false };
    }

    const ext = outputMime === "image/webp" ? ".webp" : ".jpg";
    const baseName = file.name.replace(/\.[^.]+$/, "");
    const compressedFile = new File([blob], `${baseName}${ext}`, {
      type: outputMime,
      lastModified: file.lastModified,
    });

    return {
      file: compressedFile,
      originalBytes,
      finalBytes: compressedFile.size,
      compressed: true,
    };
  } catch {
    return { file, originalBytes, finalBytes: originalBytes, compressed: false };
  }
}
