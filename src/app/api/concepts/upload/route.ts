import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import sharp from "sharp";
import { handleApiError, requireRole } from "@/lib/auth";

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB
const UPLOAD_DIR = path.join(process.cwd(), "public", "uploads", "concepts");

type DetectedType = "pdf" | "image" | "html";

function isLikelyHtml(buffer: Buffer, file: File): boolean {
  const lowerName = file.name.toLowerCase();
  const hasHtmlMeta =
    file.type === "text/html" ||
    lowerName.endsWith(".html") ||
    lowerName.endsWith(".htm");
  if (!hasHtmlMeta) return false;
  // Reject binary files disguised with .html extension
  if (buffer.includes(0x00)) return false;
  const text = buffer.toString("utf8").replace(/^\uFEFF/, "").trimStart();
  const lower = text.slice(0, 512).toLowerCase();
  return (
    lower.startsWith("<!doctype html") ||
    lower.startsWith("<html") ||
    lower.includes("<html") ||
    lower.includes("<body") ||
    lower.includes("<head") ||
    lower.startsWith("<")
  );
}

function detectFileType(buffer: Buffer, file: File): DetectedType | null {
  if (buffer.length < 12) return null;

  // PDF: %PDF-
  if (
    buffer[0] === 0x25 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x44 &&
    buffer[3] === 0x46 &&
    buffer[4] === 0x2d
  ) {
    return "pdf";
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "image";
  }

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image";
  }

  if (isLikelyHtml(buffer, file)) {
    return "html";
  }

  return null;
}

export async function POST(req: NextRequest) {
  try {
    await requireRole(1);
    const formData = await req.formData();
    const file = formData.get("file");

    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        { error: "Keine Datei hochgeladen." },
        { status: 400 }
      );
    }

    if (file.size === 0 || file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: "Die Datei darf maximal 10 MB groß sein." },
        { status: 400 }
      );
    }

    const inputBuffer = Buffer.from(await file.arrayBuffer());
    const detected = detectFileType(inputBuffer, file);

    if (!detected) {
      return NextResponse.json(
        {
          error:
            "Ungültiges Dateiformat. Erlaubt sind ausschließlich PDF, HTML, JPEG, PNG und WebP.",
        },
        { status: 400 }
      );
    }

    await fs.mkdir(UPLOAD_DIR, { recursive: true });

    const id = crypto.randomUUID();
    let filename: string;

    if (detected === "pdf") {
      filename = `${id}.pdf`;
      await fs.writeFile(path.join(UPLOAD_DIR, filename), inputBuffer);
    } else if (detected === "html") {
      filename = `${id}.html`;
      await fs.writeFile(path.join(UPLOAD_DIR, filename), inputBuffer);
    } else {
      const processed = await sharp(inputBuffer)
        .rotate()
        .resize(1920, 1920, { fit: "inside", withoutEnlargement: true })
        .webp({ quality: 88 })
        .toBuffer();
      filename = `${id}.webp`;
      await fs.writeFile(path.join(UPLOAD_DIR, filename), processed);
    }

    return NextResponse.json({
      url: `/uploads/concepts/${filename}`,
      type: detected,
      originalName: file.name,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
