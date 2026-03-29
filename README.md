# 🔍 Metadata Analyzer — EXIF, GPS, IPTC & XMP Image Privacy Tool

**Free online image metadata analyzer, remover and editor.** Analyze every EXIF, GPS, IPTC and XMP tag embedded in your photos, detect GPS coordinates with a map link, strip metadata losslessly from JPEG files and edit any field — all without uploading anything to a server. No sign-up, no ads, 100% client-side.

🌐 **Demo en vivo / Live demo:** [miguelacm.es/tools/metadata-analyzer](https://miguelacm.es/tools/metadata-analyzer)

[![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-blue?logo=typescript)](https://www.typescriptlang.org)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss)](https://tailwindcss.com)
[![License: MIT](https://img.shields.io/badge/License-MIT-green)](LICENSE)

---

## ✨ Features

- 🔍 **Análisis completo / Full metadata analysis:** Lee EXIF, GPS, IPTC y XMP con secciones organizadas: cámara, exposición, fechas, software, autor, copyright y editorial
- 🔴 **Indicador de privacidad / Privacy risk indicator:** Alerta visual inmediata — rojo si hay GPS, amarillo si hay datos del dispositivo, verde si está limpia
- 📍 **Link GPS al mapa / GPS map link:** Las coordenadas detectadas abren directamente en OpenStreetMap
- 🧹 **Limpieza lossless / Lossless clean (JPEG):** Manipulación binaria directa de segmentos — los píxeles no se tocan, cero pérdida de calidad
- ✂️ **Modos de limpieza / Clean modes:** Eliminar todo, solo GPS, o solo datos cámara/dispositivo
- ✏️ **Edición de metadatos / Metadata editing:** Modifica GPS, fecha, marca, modelo, autor y copyright sin recomprimir la imagen (solo JPEG)
- 📋 **Export JSON:** Visualiza y copia todos los metadatos en bruto como JSON
- 🌐 **Tabla de plataformas / Platform table:** Instagram, email, Telegram, Drive — cuáles eliminan metadatos y cuáles no
- 🔒 **Sin servidor / Zero server:** Tus fotos nunca salen de tu dispositivo
- 📦 **Embebible / Embeddable:** Úsalo como iframe en cualquier web

---

## 🚀 Quick start

```bash
git clone https://github.com/m-a-c-m/MetadataAnalyzer.git
cd MetadataAnalyzer
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Environment variables (optional)

```env
NEXT_PUBLIC_SITE_URL=https://miguelacm.es/tools/metadata-analyzer
```

---

## 📦 Embed on your website

### Iframe (plug & play)

```html
<iframe
  src="https://miguelacm.es/embed/metadata-analyzer"
  width="100%"
  height="700"
  style="border:none;border-radius:12px;"
  title="Metadata Analyzer — EXIF GPS IPTC"
  loading="lazy"
></iframe>
```

### Link with attribution (recommended for backlink)

```html
<a href="https://miguelacm.es/tools/metadata-analyzer" target="_blank" rel="noopener">
  Analizador de metadatos EXIF GPS gratis por MACM
</a>
```

> 💡 The link option generates a real backlink that benefits the project. Recommended if your platform supports custom HTML.

---

## 🛠 Tech Stack

| Technology | Version | Purpose |
|---|---|---|
| [Next.js](https://nextjs.org) | 16 | React framework + SSG |
| [TypeScript](https://www.typescriptlang.org) | 5 | Type safety |
| [Tailwind CSS](https://tailwindcss.com) | 4 | Styling |
| [exifr](https://github.com/MikeKovarik/exifr) | 7 | Full EXIF / GPS / IPTC / XMP parsing |
| [piexifjs](https://github.com/hMatoba/piexifjs) | 1 | Lossless EXIF writing and editing |
| [react-icons](https://react-icons.github.io/react-icons/) | 5 | Icons |

---

## 📄 License

MIT © [Miguel Ángel Colorado Marin (MACM)](https://miguelacm.es)

Built with ❤️ by **[MACM](https://miguelacm.es)** — Full Stack Developer & Cybersecurity Specialist from Guadalajara, Spain.

- 🌐 Portfolio: [miguelacm.es](https://miguelacm.es)
- 💼 LinkedIn: [linkedin.com/in/macm](https://www.linkedin.com/in/macm/)
- 🐙 GitHub: [github.com/m-a-c-m](https://github.com/m-a-c-m)
