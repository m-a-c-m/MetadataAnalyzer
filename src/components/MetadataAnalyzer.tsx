"use client";

import { useState, useCallback, useRef } from "react";
import {
  FiUpload, FiDownload, FiX, FiCopy, FiCheck,
  FiAlertTriangle, FiCheckCircle, FiAlertCircle, FiEye, FiEyeOff,
} from "react-icons/fi";
import { MdImageSearch, MdMyLocation, MdCleaningServices, MdEdit } from "react-icons/md";
import * as exifr from "exifr";

interface Props { locale?: string; }

// ─── Types ────────────────────────────────────────────────────────────────────

interface MetaField { key: string; value: string; }
interface MetaSection { label: string; fields: MetaField[]; }
interface AnalysisResult {
  fileName: string; fileSize: number; fileType: string;
  width: number; height: number;
  privacyRisk: "high" | "medium" | "low";
  privacyReasons: string[];
  sections: MetaSection[];
  gpsLat?: number; gpsLon?: number;
  rawJson: string;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatBytes(b: number) {
  if (b < 1024) return `${b} B`;
  if (b < 1048576) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / 1048576).toFixed(1)} MB`;
}

function safe(v: unknown): string {
  if (v == null) return "";
  if (Array.isArray(v)) return v.join(", ");
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

function fmtDate(v: unknown): string {
  if (!v) return "";
  if (v instanceof Date) return v.toLocaleString();
  return String(v);
}

// ─── Lossless JPEG binary strip ───────────────────────────────────────────────

const ALL_META_MARKERS = [0xE1,0xE2,0xE3,0xE4,0xE5,0xE6,0xE7,0xE8,0xE9,0xEA,0xEB,0xEC,0xED,0xEE,0xEF,0xFE];

function stripJpegSegments(buffer: ArrayBuffer, toStrip: number[]): ArrayBuffer {
  const src = new Uint8Array(buffer);
  if (src[0] !== 0xFF || src[1] !== 0xD8) throw new Error("Not a JPEG");
  const dst: number[] = [0xFF, 0xD8];
  let pos = 2;
  while (pos < src.length - 1) {
    if (src[pos] !== 0xFF) { dst.push(src[pos++]); continue; }
    const marker = src[pos + 1];
    if (marker === 0xD9) { dst.push(0xFF, 0xD9); break; }
    if (marker >= 0xD0 && marker <= 0xD7) { dst.push(0xFF, marker); pos += 2; continue; }
    if (marker === 0xDA) {
      const segLen = (src[pos + 2] << 8) | src[pos + 3];
      for (let i = pos; i < pos + 2 + segLen && i < src.length; i++) dst.push(src[i]);
      pos += 2 + segLen;
      while (pos < src.length) dst.push(src[pos++]);
      break;
    }
    if (pos + 3 >= src.length) break;
    const segLen = (src[pos + 2] << 8) | src[pos + 3];
    const end = pos + 2 + segLen;
    if (toStrip.includes(marker)) { pos = end; continue; }
    for (let i = pos; i < end && i < src.length; i++) dst.push(src[i]);
    pos = end;
  }
  return new Uint8Array(dst).buffer;
}

function dataUrlToBlob(dataUrl: string): Blob {
  const [header, data] = dataUrl.split(",");
  const mime = header.match(/:(.*?);/)?.[1] ?? "image/jpeg";
  const bytes = atob(data);
  const arr = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) arr[i] = bytes.charCodeAt(i);
  return new Blob([arr], { type: mime });
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result as string);
    r.onerror = rej;
    r.readAsDataURL(file);
  });
}

function decimalToDMS(dec: number): number[][] {
  const abs = Math.abs(dec);
  const d = Math.floor(abs);
  const mF = (abs - d) * 60;
  const m = Math.floor(mF);
  const s = Math.round((mF - m) * 60 * 1000);
  return [[d, 1], [m, 1], [s, 1000]];
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function MetadataAnalyzer({ locale = "es" }: Props) {
  const isEs = locale === "es";
  const [tab, setTab] = useState<"analyze" | "clean" | "edit">("analyze");
  const [file, setFile] = useState<File | null>(null);
  const [fileBuffer, setFileBuffer] = useState<ArrayBuffer | null>(null);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [copied, setCopied] = useState(false);
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set());
  const [showRaw, setShowRaw] = useState(false);

  // Clean tab
  const [cleanMode, setCleanMode] = useState<"all" | "gps" | "camera">("all");
  const [cleanLoading, setCleanLoading] = useState(false);

  // Edit tab
  const [editGpsLat, setEditGpsLat] = useState("");
  const [editGpsLon, setEditGpsLon] = useState("");
  const [editDate, setEditDate] = useState("");
  const [editArtist, setEditArtist] = useState("");
  const [editCopyright, setEditCopyright] = useState("");
  const [editMake, setEditMake] = useState("");
  const [editModel, setEditModel] = useState("");
  const [editSoftware, setEditSoftware] = useState("");
  const [editStatus, setEditStatus] = useState("");
  const [editLoading, setEditLoading] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // ── Analyze ──────────────────────────────────────────────────────────────────

  const analyze = useCallback(async (f: File) => {
    setLoading(true);
    try {
      const buffer = await f.arrayBuffer();
      setFileBuffer(buffer);

      // Image dimensions
      let width = 0, height = 0;
      await new Promise<void>((res) => {
        const img = new Image();
        img.onload = () => { width = img.naturalWidth; height = img.naturalHeight; URL.revokeObjectURL(img.src); res(); };
        img.onerror = () => res();
        img.src = URL.createObjectURL(f);
      });

      const [all, gps] = await Promise.all([
        exifr.parse(f, { tiff: true, exif: true, gps: true, ifd1: true, iptc: true, xmp: true, icc: false, translateKeys: true, translateValues: true, reviveValues: true }).catch(() => null),
        exifr.gps(f).catch(() => null),
      ]);

      const sections: MetaSection[] = [];
      const privacyReasons: string[] = [];
      let privacyRisk: "high" | "medium" | "low" = "low";

      // GPS
      if (gps?.latitude != null) {
        privacyRisk = "high";
        privacyReasons.push(isEs ? "Coordenadas GPS encontradas" : "GPS coordinates found");
        const gFields: MetaField[] = [
          { key: isEs ? "Latitud" : "Latitude", value: gps.latitude.toFixed(6) },
          { key: isEs ? "Longitud" : "Longitude", value: gps.longitude.toFixed(6) },
        ];
        if (all?.GPSAltitude != null) gFields.push({ key: isEs ? "Altitud" : "Altitude", value: `${Math.round(all.GPSAltitude)} m` });
        if (all?.GPSSpeed != null) gFields.push({ key: isEs ? "Velocidad GPS" : "GPS Speed", value: `${all.GPSSpeed} km/h` });
        if (all?.GPSImgDirection != null) gFields.push({ key: isEs ? "Dirección" : "Direction", value: `${Math.round(all.GPSImgDirection)}°` });
        sections.push({ label: isEs ? "📍 Ubicación GPS" : "📍 GPS Location", fields: gFields });
      }

      // Camera / Device
      const camF: MetaField[] = [];
      if (all?.Make) camF.push({ key: isEs ? "Marca" : "Make", value: safe(all.Make) });
      if (all?.Model) camF.push({ key: isEs ? "Modelo" : "Model", value: safe(all.Model) });
      if (all?.LensModel) camF.push({ key: isEs ? "Objetivo" : "Lens", value: safe(all.LensModel) });
      if (all?.LensMake) camF.push({ key: "Lens Make", value: safe(all.LensMake) });
      if (all?.BodySerialNumber) camF.push({ key: isEs ? "N° Serie cuerpo" : "Body Serial", value: safe(all.BodySerialNumber) });
      if (all?.LensSerialNumber) camF.push({ key: isEs ? "N° Serie objetivo" : "Lens Serial", value: safe(all.LensSerialNumber) });
      if (all?.CameraOwnerName) camF.push({ key: isEs ? "Propietario cámara" : "Camera Owner", value: safe(all.CameraOwnerName) });
      if (camF.length > 0) {
        if (privacyRisk !== "high") privacyRisk = "medium";
        privacyReasons.push(isEs ? "Datos del dispositivo detectados" : "Device data detected");
        sections.push({ label: isEs ? "📷 Cámara / Dispositivo" : "📷 Camera / Device", fields: camF });
      }

      // Exposure
      const expF: MetaField[] = [];
      if (all?.ISO) expF.push({ key: "ISO", value: safe(all.ISO) });
      if (all?.FNumber) expF.push({ key: isEs ? "Apertura" : "Aperture", value: `f/${all.FNumber}` });
      if (all?.ExposureTime) expF.push({ key: isEs ? "Velocidad" : "Shutter", value: all.ExposureTime < 1 ? `1/${Math.round(1 / all.ExposureTime)}s` : `${all.ExposureTime}s` });
      if (all?.FocalLength) expF.push({ key: isEs ? "Focal" : "Focal Length", value: `${all.FocalLength} mm` });
      if (all?.FocalLengthIn35mmFormat) expF.push({ key: "35mm equiv.", value: `${all.FocalLengthIn35mmFormat} mm` });
      if (all?.Flash != null) expF.push({ key: "Flash", value: safe(all.Flash) });
      if (all?.WhiteBalance != null) expF.push({ key: isEs ? "Balance blanco" : "White Balance", value: safe(all.WhiteBalance) });
      if (all?.MeteringMode) expF.push({ key: isEs ? "Medición" : "Metering", value: safe(all.MeteringMode) });
      if (all?.ExposureMode != null) expF.push({ key: isEs ? "Modo expo." : "Exp. Mode", value: safe(all.ExposureMode) });
      if (all?.ExposureBiasValue != null) expF.push({ key: "EV", value: `${all.ExposureBiasValue} EV` });
      if (expF.length > 0) sections.push({ label: isEs ? "⚙️ Ajustes de exposición" : "⚙️ Exposure Settings", fields: expF });

      // Dates
      const dateF: MetaField[] = [];
      if (all?.DateTimeOriginal) dateF.push({ key: isEs ? "Fecha captura" : "Date taken", value: fmtDate(all.DateTimeOriginal) });
      if (all?.DateTimeDigitized) dateF.push({ key: isEs ? "Digitalización" : "Digitized", value: fmtDate(all.DateTimeDigitized) });
      if (all?.DateTime) dateF.push({ key: isEs ? "Modificación" : "Modified", value: fmtDate(all.DateTime) });
      if (all?.CreateDate) dateF.push({ key: isEs ? "Creación (XMP)" : "Create Date (XMP)", value: fmtDate(all.CreateDate) });
      if (dateF.length > 0) sections.push({ label: isEs ? "📅 Fechas" : "📅 Dates", fields: dateF });

      // Software
      const softF: MetaField[] = [];
      if (all?.Software) softF.push({ key: "Software", value: safe(all.Software) });
      if (all?.ProcessingSoftware) softF.push({ key: isEs ? "Software proceso" : "Processing", value: safe(all.ProcessingSoftware) });
      if (softF.length > 0) {
        if (privacyRisk === "low") privacyRisk = "medium";
        privacyReasons.push(isEs ? "Software de edición detectado" : "Editing software detected");
        sections.push({ label: isEs ? "💻 Software" : "💻 Software", fields: softF });
      }

      // Author / Copyright
      const authF: MetaField[] = [];
      if (all?.Artist) authF.push({ key: isEs ? "Autor" : "Artist", value: safe(all.Artist) });
      if (all?.Copyright) authF.push({ key: "Copyright", value: safe(all.Copyright) });
      if (all?.Creator) authF.push({ key: isEs ? "Creador (IPTC)" : "Creator (IPTC)", value: safe(all.Creator) });
      if (all?.CopyrightNotice) authF.push({ key: isEs ? "Aviso © " : "© Notice", value: safe(all.CopyrightNotice) });
      if (authF.length > 0) sections.push({ label: isEs ? "© Autor / Copyright" : "© Author / Copyright", fields: authF });

      // IPTC
      const iptcF: MetaField[] = [];
      if (all?.ObjectName) iptcF.push({ key: isEs ? "Titular" : "Headline", value: safe(all.ObjectName) });
      if (all?.Caption) iptcF.push({ key: isEs ? "Descripción" : "Caption", value: safe(all.Caption) });
      if (all?.Keywords?.length) iptcF.push({ key: isEs ? "Keywords" : "Keywords", value: Array.isArray(all.Keywords) ? all.Keywords.join(", ") : safe(all.Keywords) });
      if (all?.City) iptcF.push({ key: isEs ? "Ciudad" : "City", value: safe(all.City) });
      if (all?.Country) iptcF.push({ key: isEs ? "País" : "Country", value: safe(all.Country) });
      if (iptcF.length > 0) sections.push({ label: "IPTC Editorial", fields: iptcF });

      // Image technical
      const imgF: MetaField[] = [];
      if (width || all?.ImageWidth) imgF.push({ key: isEs ? "Resolución" : "Resolution", value: `${all?.ImageWidth ?? width} × ${all?.ImageHeight ?? height} px` });
      if (all?.XResolution) imgF.push({ key: "DPI", value: `${all.XResolution} × ${all.YResolution ?? all.XResolution}` });
      if (all?.ColorSpace) imgF.push({ key: isEs ? "Espacio color" : "Color Space", value: safe(all.ColorSpace) });
      if (all?.BitsPerSample) imgF.push({ key: isEs ? "Bits/muestra" : "Bits/Sample", value: safe(all.BitsPerSample) });
      if (all?.Orientation) imgF.push({ key: isEs ? "Orientación" : "Orientation", value: safe(all.Orientation) });
      if (imgF.length > 0) sections.push({ label: isEs ? "🖼 Imagen" : "🖼 Image", fields: imgF });

      // Pre-fill edit tab
      if (gps?.latitude) setEditGpsLat(gps.latitude.toFixed(6));
      if (gps?.longitude) setEditGpsLon(gps.longitude.toFixed(6));
      if (all?.DateTimeOriginal instanceof Date) setEditDate(all.DateTimeOriginal.toISOString().slice(0, 16));
      if (all?.Artist) setEditArtist(safe(all.Artist));
      if (all?.Copyright) setEditCopyright(safe(all.Copyright));
      if (all?.Make) setEditMake(safe(all.Make));
      if (all?.Model) setEditModel(safe(all.Model));
      if (all?.Software) setEditSoftware(safe(all.Software));

      // Expand all sections by default
      setExpandedSections(new Set(sections.map((s) => s.label)));

      setResult({
        fileName: f.name, fileSize: f.size, fileType: f.type,
        width: width || all?.ImageWidth || 0,
        height: height || all?.ImageHeight || 0,
        privacyRisk, privacyReasons, sections,
        gpsLat: gps?.latitude, gpsLon: gps?.longitude,
        rawJson: JSON.stringify(all ?? {}, null, 2),
      });
    } finally {
      setLoading(false);
    }
  }, [isEs]);

  const handleFile = useCallback((f: File) => {
    if (!f.type.startsWith("image/") && !f.name.match(/\.(jpg|jpeg|png|webp|tiff?|heic|avif|bmp)$/i)) return;
    setFile(f); setResult(null); setEditStatus("");
    analyze(f);
  }, [analyze]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault(); setIsDragging(false);
    const f = e.dataTransfer.files[0];
    if (f) handleFile(f);
  }, [handleFile]);

  // ── Clean ─────────────────────────────────────────────────────────────────────

  const handleClean = useCallback(async () => {
    if (!file || !fileBuffer) return;
    setCleanLoading(true);
    try {
      const isJpeg = /\.jpe?g$/i.test(file.name) || file.type === "image/jpeg";
      let outBuffer: ArrayBuffer;

      if (cleanMode === "all") {
        if (isJpeg) {
          outBuffer = stripJpegSegments(fileBuffer, ALL_META_MARKERS);
        } else {
          // Canvas re-encode (lossless for PNG)
          const blob = await new Promise<Blob>((resolve, reject) => {
            const img = new Image();
            img.onload = () => {
              const c = document.createElement("canvas");
              c.width = img.naturalWidth; c.height = img.naturalHeight;
              c.getContext("2d")!.drawImage(img, 0, 0);
              c.toBlob((b) => b ? resolve(b) : reject(), file.type, 1.0);
              URL.revokeObjectURL(img.src);
            };
            img.src = URL.createObjectURL(file);
          });
          outBuffer = await blob.arrayBuffer();
        }
      } else if (cleanMode === "gps") {
        if (isJpeg) {
          const piexif = (await import("piexifjs")).default;
          const dataUrl = await fileToDataUrl(file);
          const exifObj = piexif.load(dataUrl);
          delete exifObj["GPS"];
          const exifStr = piexif.dump(exifObj);
          const cleaned = piexif.remove(dataUrl);
          const newDataUrl = piexif.insert(exifStr, cleaned);
          outBuffer = await dataUrlToBlob(newDataUrl).arrayBuffer();
        } else {
          outBuffer = fileBuffer; // non-JPEG rarely has GPS
        }
      } else {
        // camera mode: strip EXIF + IPTC, keep APP0 (JFIF)
        if (isJpeg) {
          outBuffer = stripJpegSegments(fileBuffer, [0xE1, 0xED]);
        } else {
          const blob = await new Promise<Blob>((resolve, reject) => {
            const img = new Image();
            img.onload = () => {
              const c = document.createElement("canvas");
              c.width = img.naturalWidth; c.height = img.naturalHeight;
              c.getContext("2d")!.drawImage(img, 0, 0);
              c.toBlob((b) => b ? resolve(b) : reject(), file.type, 1.0);
              URL.revokeObjectURL(img.src);
            };
            img.src = URL.createObjectURL(file);
          });
          outBuffer = await blob.arrayBuffer();
        }
      }

      const ext = file.name.split(".").pop() ?? "jpg";
      const base = file.name.replace(/\.[^.]+$/, "");
      const blob = new Blob([outBuffer], { type: file.type });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = `${base}_clean.${ext}`; a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error(err);
    } finally {
      setCleanLoading(false);
    }
  }, [file, fileBuffer, cleanMode]);

  // ── Edit & download ───────────────────────────────────────────────────────────

  const handleEdit = useCallback(async () => {
    if (!file) return;
    setEditLoading(true); setEditStatus("");
    try {
      const isJpeg = /\.jpe?g$/i.test(file.name) || file.type === "image/jpeg";
      if (!isJpeg) {
        setEditStatus(isEs ? "La edición de metadatos solo está disponible para JPEG." : "Metadata editing is only available for JPEG.");
        setEditLoading(false); return;
      }
      const piexif = (await import("piexifjs")).default;
      const dataUrl = await fileToDataUrl(file);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let exifObj: any;
      try { exifObj = piexif.load(dataUrl); }
      catch { exifObj = { "0th": {}, "Exif": {}, "GPS": {}, "1st": {} }; }

      const z = exifObj["0th"] ?? {};
      const e = exifObj["Exif"] ?? {};
      const g: Record<number, unknown> = { ...exifObj["GPS"] };

      if (editArtist) z[piexif.ImageIFD.Artist] = editArtist;
      if (editCopyright) z[piexif.ImageIFD.Copyright] = editCopyright;
      if (editMake) z[piexif.ImageIFD.Make] = editMake;
      if (editModel) z[piexif.ImageIFD.Model] = editModel;
      if (editSoftware) z[piexif.ImageIFD.Software] = editSoftware;

      if (editDate) {
        const d = new Date(editDate);
        const p = (n: number) => String(n).padStart(2, "0");
        const s = `${d.getFullYear()}:${p(d.getMonth()+1)}:${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
        z[piexif.ImageIFD.DateTime] = s;
        e[piexif.ExifIFD.DateTimeOriginal] = s;
        e[piexif.ExifIFD.DateTimeDigitized] = s;
      }

      const lat = parseFloat(editGpsLat);
      const lon = parseFloat(editGpsLon);
      if (!isNaN(lat) && !isNaN(lon)) {
        g[piexif.GPSIFD.GPSVersionID] = [2, 3, 0, 0];
        g[piexif.GPSIFD.GPSLatitudeRef] = lat >= 0 ? "N" : "S";
        g[piexif.GPSIFD.GPSLatitude] = decimalToDMS(lat);
        g[piexif.GPSIFD.GPSLongitudeRef] = lon >= 0 ? "E" : "W";
        g[piexif.GPSIFD.GPSLongitude] = decimalToDMS(lon);
      }

      exifObj["0th"] = z; exifObj["Exif"] = e; exifObj["GPS"] = g;
      const exifStr = piexif.dump(exifObj);
      const cleaned = piexif.remove(dataUrl);
      const newDataUrl = piexif.insert(exifStr, cleaned);

      const blob = dataUrlToBlob(newDataUrl);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${file.name.replace(/\.[^.]+$/, "")}_edited.jpg`;
      a.click();
      URL.revokeObjectURL(url);
      setEditStatus(isEs ? "✅ Descargando imagen con metadatos editados..." : "✅ Downloading image with edited metadata...");
    } catch (err) {
      console.error(err);
      setEditStatus(isEs ? "Error al editar los metadatos." : "Failed to edit metadata.");
    } finally {
      setEditLoading(false);
    }
  }, [file, editArtist, editCopyright, editMake, editModel, editSoftware, editDate, editGpsLat, editGpsLon, isEs]);

  const handleCopyJson = useCallback(async () => {
    if (!result) return;
    await navigator.clipboard.writeText(result.rawJson);
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  }, [result]);

  const toggleSection = (label: string) => {
    setExpandedSections((prev) => {
      const next = new Set(prev);
      next.has(label) ? next.delete(label) : next.add(label);
      return next;
    });
  };

  const riskConfig = {
    high: { icon: <FiAlertCircle className="text-red-400 text-lg shrink-0" />, bar: "bg-red-500", label: isEs ? "Riesgo ALTO — GPS encontrado" : "HIGH risk — GPS found", sub: isEs ? "Esta imagen revela tu ubicación exacta. Elimina los metadatos antes de publicarla." : "This image reveals your exact location. Strip metadata before sharing.", border: "border-red-500/30 bg-red-500/5" },
    medium: { icon: <FiAlertTriangle className="text-yellow-400 text-lg shrink-0" />, bar: "bg-yellow-500", label: isEs ? "Riesgo MEDIO — datos del dispositivo" : "MEDIUM risk — device data", sub: isEs ? "Contiene información del dispositivo o software. Sin GPS, pero puede revelar tu equipo." : "Contains device or software info. No GPS, but reveals your equipment.", border: "border-yellow-500/30 bg-yellow-500/5" },
    low: { icon: <FiCheckCircle className="text-green-400 text-lg shrink-0" />, bar: "bg-green-500", label: isEs ? "Riesgo BAJO — sin datos sensibles" : "LOW risk — no sensitive data", sub: isEs ? "No se encontraron datos de ubicación ni información personal sensible." : "No location data or sensitive personal information found.", border: "border-green-500/30 bg-green-500/5" },
  };

  // ── Render ────────────────────────────────────────────────────────────────────

  return (
    <div className="w-full max-w-3xl mx-auto space-y-4">
      {/* Header */}
      <div className="flex items-center gap-3 mb-2">
        <MdImageSearch className="text-primary text-3xl shrink-0" />
        <div>
          <h2 className="text-xl font-bold text-white leading-tight">
            {isEs ? "Analizador de Metadatos" : "Image Metadata Analyzer"}
          </h2>
          <p className="text-sm text-text-muted">
            EXIF · GPS · IPTC · XMP ·{" "}
            {isEs ? "100% en el navegador — nada sale de tu dispositivo" : "100% in browser — nothing leaves your device"}
          </p>
        </div>
      </div>

      {/* Drop zone or file info */}
      {!file ? (
        <div
          onDrop={handleDrop}
          onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
          onDragLeave={() => setIsDragging(false)}
          onClick={() => fileInputRef.current?.click()}
          className={`flex cursor-pointer flex-col items-center justify-center gap-4 rounded-2xl border-2 border-dashed px-6 py-14 transition-all ${
            isDragging ? "border-primary bg-primary/10" : "border-border/40 bg-surface/40 hover:border-primary/40 hover:bg-surface/60"
          }`}
        >
          <FiUpload className={`text-4xl transition-colors ${isDragging ? "text-primary" : "text-text-muted/50"}`} />
          <div className="text-center">
            <p className="font-medium text-white">
              {isEs ? "Arrastra tu imagen aquí" : "Drop your image here"}
            </p>
            <p className="mt-1 text-sm text-text-muted/60">
              JPEG · PNG · WebP · HEIC · TIFF · AVIF
            </p>
          </div>
          <span className="rounded-full border border-primary/30 bg-primary/10 px-4 py-1.5 text-sm text-primary">
            {isEs ? "o haz clic para seleccionar" : "or click to select"}
          </span>
          <input ref={fileInputRef} type="file" accept="image/*" className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }} />
        </div>
      ) : (
        <div className="flex items-center gap-3 rounded-xl border border-border/30 bg-surface/60 px-4 py-3">
          <MdImageSearch className="text-primary text-2xl shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="truncate text-sm font-medium text-white">{result?.fileName ?? file.name}</p>
            <p className="text-xs text-text-muted">
              {formatBytes(file.size)} · {result ? `${result.width}×${result.height}px` : ""}
            </p>
          </div>
          <button
            onClick={() => { setFile(null); setResult(null); setEditStatus(""); fileInputRef.current?.click(); }}
            className="rounded-lg border border-border/30 bg-surface/60 px-3 py-1.5 text-xs text-text-muted hover:text-white transition-colors"
          >
            {isEs ? "Cambiar" : "Change"}
          </button>
          <button onClick={() => { setFile(null); setResult(null); setEditStatus(""); }} className="text-text-muted/50 hover:text-red-400 transition-colors">
            <FiX />
          </button>
          <input ref={fileInputRef} type="file" accept="image/*" className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }} />
        </div>
      )}

      {/* Loading */}
      {loading && (
        <div className="flex items-center gap-3 rounded-xl border border-primary/20 bg-primary/10 px-4 py-4">
          <span className="h-5 w-5 shrink-0 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <span className="text-sm text-primary/80">
            {isEs ? "Analizando metadatos..." : "Analyzing metadata..."}
          </span>
        </div>
      )}

      {/* Tabs */}
      {result && !loading && (
        <>
          <div className="flex rounded-xl bg-surface/60 p-1 gap-1">
            {(["analyze", "clean", "edit"] as const).map((t) => {
              const icons = { analyze: <MdImageSearch size={15} />, clean: <MdCleaningServices size={15} />, edit: <MdEdit size={15} /> };
              const labels = {
                analyze: isEs ? "Analizar" : "Analyze",
                clean: isEs ? "Limpiar" : "Clean",
                edit: isEs ? "Editar" : "Edit",
              };
              return (
                <button key={t} onClick={() => setTab(t)}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-medium transition-colors ${
                    tab === t ? "bg-primary text-white shadow" : "text-text-muted hover:text-white"
                  }`}
                >
                  {icons[t]} {labels[t]}
                </button>
              );
            })}
          </div>

          {/* ── TAB: ANALYZE ── */}
          {tab === "analyze" && (
            <div className="space-y-4">
              {/* Privacy risk banner */}
              <div className={`flex items-start gap-3 rounded-xl border px-4 py-4 ${riskConfig[result.privacyRisk].border}`}>
                {riskConfig[result.privacyRisk].icon}
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-white text-sm">{riskConfig[result.privacyRisk].label}</p>
                  <p className="text-xs text-text-muted mt-0.5">{riskConfig[result.privacyRisk].sub}</p>
                  {result.privacyReasons.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {result.privacyReasons.map((r) => (
                        <span key={r} className="rounded-full bg-surface/80 px-2 py-0.5 text-xs text-text-muted">{r}</span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* GPS map link */}
              {result.gpsLat != null && result.gpsLon != null && (
                <a
                  href={`https://www.openstreetmap.org/?mlat=${result.gpsLat}&mlon=${result.gpsLon}&zoom=15`}
                  target="_blank" rel="noopener noreferrer"
                  className="flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/5 px-4 py-3 text-sm text-red-400 hover:bg-red-500/10 transition-colors"
                >
                  <MdMyLocation className="shrink-0" />
                  {isEs
                    ? `Ver en mapa: ${result.gpsLat.toFixed(4)}, ${result.gpsLon.toFixed(4)} →`
                    : `View on map: ${result.gpsLat.toFixed(4)}, ${result.gpsLon.toFixed(4)} →`}
                </a>
              )}

              {/* No metadata */}
              {result.sections.length === 0 && (
                <div className="rounded-xl border border-green-500/20 bg-green-500/5 px-4 py-6 text-center">
                  <FiCheckCircle className="mx-auto mb-2 text-2xl text-green-400" />
                  <p className="text-sm text-green-400 font-medium">
                    {isEs ? "No se encontraron metadatos embebidos." : "No embedded metadata found."}
                  </p>
                </div>
              )}

              {/* Metadata sections */}
              {result.sections.map((sec) => (
                <div key={sec.label} className="rounded-xl border border-border/20 bg-surface/40 overflow-hidden">
                  <button
                    onClick={() => toggleSection(sec.label)}
                    className="flex w-full items-center justify-between px-4 py-3 text-sm font-semibold text-white hover:bg-surface/60 transition-colors"
                  >
                    <span>{sec.label}</span>
                    <span className={`text-text-muted/60 transition-transform duration-200 ${expandedSections.has(sec.label) ? "rotate-180" : ""}`}>▾</span>
                  </button>
                  {expandedSections.has(sec.label) && (
                    <div className="border-t border-border/20 px-4 py-3 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5">
                      {sec.fields.map((f) => (
                        <div key={f.key}>
                          <p className="text-xs text-text-muted/60">{f.key}</p>
                          <p className="text-sm text-white font-mono break-all">{f.value}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}

              {/* Stats bar */}
              <div className="grid grid-cols-3 gap-3">
                {[
                  { label: isEs ? "Secciones" : "Sections", value: result.sections.length },
                  { label: isEs ? "Campos" : "Fields", value: result.sections.reduce((a, s) => a + s.fields.length, 0) },
                  { label: isEs ? "Tipo" : "Type", value: result.fileType.split("/")[1]?.toUpperCase() ?? "—" },
                ].map((s) => (
                  <div key={s.label} className="rounded-xl border border-border/20 bg-surface/40 px-3 py-2.5 text-center">
                    <p className="text-lg font-bold text-primary tabular-nums">{s.value}</p>
                    <p className="text-xs text-text-muted">{s.label}</p>
                  </div>
                ))}
              </div>

              {/* Raw JSON */}
              <div className="rounded-xl border border-border/20 bg-surface/40">
                <button onClick={() => setShowRaw((v) => !v)}
                  className="flex w-full items-center justify-between px-4 py-3 text-sm text-text-muted hover:text-white transition-colors"
                >
                  <span className="flex items-center gap-2">
                    {showRaw ? <FiEyeOff size={14} /> : <FiEye size={14} />}
                    {isEs ? "JSON completo (todos los tags)" : "Full JSON (all tags)"}
                  </span>
                  <button
                    onClick={(e) => { e.stopPropagation(); handleCopyJson(); }}
                    className="flex items-center gap-1.5 rounded-md px-2 py-1 text-xs transition-colors hover:bg-surface/80"
                  >
                    {copied ? <FiCheck size={12} className="text-green-400" /> : <FiCopy size={12} />}
                    {copied ? (isEs ? "Copiado" : "Copied") : (isEs ? "Copiar JSON" : "Copy JSON")}
                  </button>
                </button>
                {showRaw && (
                  <pre className="border-t border-border/20 overflow-x-auto p-4 text-xs text-text-muted/80 max-h-64 font-mono">
                    {result.rawJson}
                  </pre>
                )}
              </div>
            </div>
          )}

          {/* ── TAB: CLEAN ── */}
          {tab === "clean" && (
            <div className="space-y-4">
              <div className="rounded-xl border border-blue-500/20 bg-blue-500/5 px-4 py-3 text-sm text-blue-300">
                {isEs
                  ? "🔒 La limpieza es sin pérdida para JPEG (manipulación binaria directa). Los píxeles no se tocan."
                  : "🔒 Cleaning is lossless for JPEG (direct binary manipulation). Pixels are never touched."}
              </div>

              <div className="space-y-2">
                <p className="text-sm font-medium text-text-muted mb-3">
                  {isEs ? "¿Qué quieres eliminar?" : "What do you want to remove?"}
                </p>
                {([
                  { id: "all" as const, label: isEs ? "Todo (recomendado)" : "Everything (recommended)", desc: isEs ? "Elimina EXIF, GPS, IPTC, XMP, comentarios — sin ningún rastro" : "Removes EXIF, GPS, IPTC, XMP, comments — zero trace" },
                  { id: "gps" as const, label: isEs ? "Solo GPS" : "GPS only", desc: isEs ? "Elimina únicamente las coordenadas. Mantiene el resto de metadatos" : "Removes only coordinates. Keeps all other metadata" },
                  { id: "camera" as const, label: isEs ? "Solo cámara / dispositivo" : "Camera / device only", desc: isEs ? "Elimina marca, modelo, objetivo, número de serie" : "Removes make, model, lens, serial numbers" },
                ] as const).map((opt) => (
                  <label key={opt.id}
                    className={`flex cursor-pointer items-start gap-3 rounded-xl border px-4 py-3.5 transition-all ${
                      cleanMode === opt.id ? "border-primary/50 bg-primary/10" : "border-border/25 bg-surface/40 hover:border-border/50"
                    }`}
                  >
                    <input type="radio" name="cleanMode" value={opt.id} checked={cleanMode === opt.id}
                      onChange={() => setCleanMode(opt.id)} className="mt-0.5 accent-primary shrink-0" />
                    <div>
                      <p className="text-sm font-medium text-white">{opt.label}</p>
                      <p className="text-xs text-text-muted mt-0.5">{opt.desc}</p>
                    </div>
                  </label>
                ))}
              </div>

              <button
                onClick={handleClean}
                disabled={cleanLoading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-primary/80 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {cleanLoading ? (
                  <><span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />{isEs ? "Procesando..." : "Processing..."}</>
                ) : (
                  <><FiDownload size={15} />{isEs ? "Limpiar y descargar" : "Clean and download"}</>
                )}
              </button>

              <p className="text-center text-xs text-text-muted/50">
                {isEs ? "El archivo descargado no contiene los metadatos seleccionados." : "The downloaded file will not contain the selected metadata."}
              </p>
            </div>
          )}

          {/* ── TAB: EDIT ── */}
          {tab === "edit" && (
            <div className="space-y-5">
              <div className="rounded-xl border border-yellow-500/20 bg-yellow-500/5 px-4 py-3 text-sm text-yellow-300">
                {isEs
                  ? "Solo JPEG. Los cambios se escriben en los metadatos sin recomprimir la imagen."
                  : "JPEG only. Changes are written to metadata without re-encoding the image."}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* GPS */}
                <div className="sm:col-span-2">
                  <p className="mb-2 text-sm font-semibold text-white">
                    {isEs ? "📍 Coordenadas GPS" : "📍 GPS Coordinates"}
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs text-text-muted">{isEs ? "Latitud (ej: 40.4168)" : "Latitude (e.g. 40.4168)"}</label>
                      <input type="number" step="0.000001" value={editGpsLat} onChange={(e) => setEditGpsLat(e.target.value)}
                        placeholder="40.416775"
                        className="w-full rounded-lg border border-border/40 bg-surface/80 px-3 py-2 text-sm text-white placeholder-text-muted/30 focus:border-primary focus:outline-none" />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs text-text-muted">{isEs ? "Longitud (ej: -3.7038)" : "Longitude (e.g. -3.7038)"}</label>
                      <input type="number" step="0.000001" value={editGpsLon} onChange={(e) => setEditGpsLon(e.target.value)}
                        placeholder="-3.703790"
                        className="w-full rounded-lg border border-border/40 bg-surface/80 px-3 py-2 text-sm text-white placeholder-text-muted/30 focus:border-primary focus:outline-none" />
                    </div>
                  </div>
                </div>

                {/* Date */}
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-sm font-semibold text-white">{isEs ? "📅 Fecha de captura" : "📅 Date taken"}</label>
                  <input type="datetime-local" value={editDate} onChange={(e) => setEditDate(e.target.value)}
                    className="w-full rounded-lg border border-border/40 bg-surface/80 px-3 py-2 text-sm text-white focus:border-primary focus:outline-none" />
                </div>

                {/* Make / Model */}
                <div>
                  <label className="mb-1 block text-xs text-text-muted">{isEs ? "Marca cámara" : "Camera Make"}</label>
                  <input value={editMake} onChange={(e) => setEditMake(e.target.value)} placeholder="Canon, Sony, Apple..."
                    className="w-full rounded-lg border border-border/40 bg-surface/80 px-3 py-2 text-sm text-white placeholder-text-muted/30 focus:border-primary focus:outline-none" />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-text-muted">{isEs ? "Modelo" : "Model"}</label>
                  <input value={editModel} onChange={(e) => setEditModel(e.target.value)} placeholder="EOS R5, iPhone 15..."
                    className="w-full rounded-lg border border-border/40 bg-surface/80 px-3 py-2 text-sm text-white placeholder-text-muted/30 focus:border-primary focus:outline-none" />
                </div>

                {/* Author / Copyright */}
                <div>
                  <label className="mb-1 block text-xs text-text-muted">{isEs ? "Autor (Artist)" : "Author (Artist)"}</label>
                  <input value={editArtist} onChange={(e) => setEditArtist(e.target.value)} placeholder="Tu nombre"
                    className="w-full rounded-lg border border-border/40 bg-surface/80 px-3 py-2 text-sm text-white placeholder-text-muted/30 focus:border-primary focus:outline-none" />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-text-muted">Copyright</label>
                  <input value={editCopyright} onChange={(e) => setEditCopyright(e.target.value)} placeholder="© 2025 Tu nombre"
                    className="w-full rounded-lg border border-border/40 bg-surface/80 px-3 py-2 text-sm text-white placeholder-text-muted/30 focus:border-primary focus:outline-none" />
                </div>

                {/* Software */}
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs text-text-muted">Software</label>
                  <input value={editSoftware} onChange={(e) => setEditSoftware(e.target.value)} placeholder="Adobe Lightroom, Photoshop..."
                    className="w-full rounded-lg border border-border/40 bg-surface/80 px-3 py-2 text-sm text-white placeholder-text-muted/30 focus:border-primary focus:outline-none" />
                </div>
              </div>

              <button
                onClick={handleEdit}
                disabled={editLoading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-primary/80 disabled:opacity-60"
              >
                {editLoading ? (
                  <><span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />{isEs ? "Guardando..." : "Saving..."}</>
                ) : (
                  <><FiDownload size={15} />{isEs ? "Guardar y descargar" : "Save and download"}</>
                )}
              </button>

              {editStatus && (
                <p className={`text-center text-sm ${editStatus.startsWith("✅") ? "text-green-400" : "text-red-400"}`}>
                  {editStatus}
                </p>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
