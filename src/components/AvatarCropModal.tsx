"use client";

import React, { useCallback, useState } from "react";
import Cropper, { type Area } from "react-easy-crop";
import { AnimatePresence, motion } from "framer-motion";
import { Upload, X, ZoomIn, Check, Loader2 } from "lucide-react";
import type { ClientUser } from "@/types/app";

interface AvatarCropModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (user: ClientUser) => void;
}

const MAX_FILE_SIZE = 2 * 1024 * 1024; // 2 MB

async function getCroppedBlob(
  imageSrc: string,
  pixelCrop: Area
): Promise<Blob> {
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = imageSrc;
  });

  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas-Kontext nicht verfügbar");
  }

  ctx.drawImage(
    image,
    pixelCrop.x,
    pixelCrop.y,
    pixelCrop.width,
    pixelCrop.height,
    0,
    0,
    512,
    512
  );

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Bild konnte nicht verarbeitet werden"));
      },
      "image/webp",
      0.92
    );
  });
}

export function AvatarCropModal({
  isOpen,
  onClose,
  onSuccess,
}: AvatarCropModalProps) {
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const resetState = useCallback(() => {
    if (imageSrc) {
      URL.revokeObjectURL(imageSrc);
    }
    setImageSrc(null);
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setCroppedAreaPixels(null);
    setError(null);
    setUploading(false);
  }, [imageSrc]);

  const handleClose = () => {
    if (uploading) return;
    resetState();
    onClose();
  };

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    setError(null);

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Nur JPEG, PNG oder WebP Dateien sind erlaubt.");
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setError("Die Datei darf maximal 2 MB groß sein.");
      return;
    }

    const url = URL.createObjectURL(file);
    setImageSrc(url);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    handleFile(e.dataTransfer.files?.[0]);
  };

  const handleUpload = async () => {
    if (!imageSrc || !croppedAreaPixels) return;
    setUploading(true);
    setError(null);

    try {
      const blob = await getCroppedBlob(imageSrc, croppedAreaPixels);
      if (blob.size > MAX_FILE_SIZE) {
        setError("Das zugeschnittene Bild überschreitet 2 MB.");
        setUploading(false);
        return;
      }

      const formData = new FormData();
      formData.append("avatar", blob, "avatar.webp");

      const res = await fetch("/api/user/avatar", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Upload fehlgeschlagen.");
        setUploading(false);
        return;
      }

      onSuccess(data.user);
      resetState();
      onClose();
    } catch {
      setError("Netzwerkfehler beim Hochladen des Profilbildes.");
      setUploading(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={handleClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={{ duration: 0.2 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/95 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
              <div>
                <h2 className="text-base font-semibold text-white">
                  Profilbild bearbeiten
                </h2>
                <p className="text-xs text-slate-400">
                  1:1 Zuschnitt · JPEG, PNG oder WebP · Max. 2 MB
                </p>
              </div>
              <button
                onClick={handleClose}
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6">
              {error && (
                <div className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-sm text-red-300">
                  {error}
                </div>
              )}

              {!imageSrc ? (
                <label
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={onDrop}
                  className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-10 text-center transition ${
                    isDragging
                      ? "border-blue-500 bg-blue-500/10"
                      : "border-slate-700 bg-slate-950/50 hover:border-slate-500"
                  }`}
                >
                  <div className="mb-3 rounded-full bg-slate-800 p-3 text-blue-400">
                    <Upload className="h-6 w-6" />
                  </div>
                  <p className="text-sm font-medium text-slate-200">
                    Bild hierher ziehen oder klicken
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Wird serverseitig auf 256×256px WebP optimiert
                  </p>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => handleFile(e.target.files?.[0])}
                  />
                </label>
              ) : (
                <div className="space-y-4">
                  <div className="relative h-72 w-full overflow-hidden rounded-xl bg-slate-950">
                    <Cropper
                      image={imageSrc}
                      crop={crop}
                      zoom={zoom}
                      aspect={1}
                      cropShape="round"
                      showGrid={false}
                      onCropChange={setCrop}
                      onZoomChange={setZoom}
                      onCropComplete={(_, areaPixels) =>
                        setCroppedAreaPixels(areaPixels)
                      }
                    />
                  </div>

                  <div className="flex items-center gap-3">
                    <ZoomIn className="h-4 w-4 text-slate-400" />
                    <input
                      type="range"
                      min={1}
                      max={3}
                      step={0.05}
                      value={zoom}
                      onChange={(e) => setZoom(Number(e.target.value))}
                      className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-slate-800 accent-blue-500"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-slate-800 bg-slate-950/40 px-6 py-4">
              {imageSrc ? (
                <button
                  type="button"
                  onClick={resetState}
                  disabled={uploading}
                  className="text-xs font-medium text-slate-400 transition hover:text-slate-200"
                >
                  Anderes Bild wählen
                </button>
              ) : (
                <span />
              )}
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleClose}
                  disabled={uploading}
                  className="rounded-xl border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 transition hover:bg-slate-800"
                >
                  Abbrechen
                </button>
                {imageSrc && (
                  <button
                    type="button"
                    onClick={handleUpload}
                    disabled={uploading}
                    className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-lg shadow-blue-600/25 transition hover:bg-blue-500 disabled:opacity-60"
                  >
                    {uploading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Speichern...
                      </>
                    ) : (
                      <>
                        <Check className="h-4 w-4" />
                        Zuschneiden & Speichern
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
