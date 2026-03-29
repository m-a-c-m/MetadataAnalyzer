import MetadataAnalyzer from "@/components/MetadataAnalyzer";
import { MdImageSearch } from "react-icons/md";

const EMBED_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://miguelacm.es/tools/metadata-analyzer";

export default function Home() {
  return (
    <main className="min-h-screen px-4 py-12 sm:px-6">
      <div className="mx-auto max-w-4xl">

        {/* Hero */}
        <div className="mb-10 text-center">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-4 py-1.5 text-sm text-primary">
            <MdImageSearch className="text-base" />
            Herramienta gratuita · Free tool
          </div>
          <h1 className="mb-4 text-4xl font-bold text-white sm:text-5xl">
            <span className="gradient-text">Analizador de Metadatos</span>
            <br />
            <span className="text-2xl font-medium text-text-muted sm:text-3xl">EXIF · GPS · IPTC · XMP</span>
          </h1>
          <p className="mx-auto max-w-2xl text-base text-text-muted">
            Analiza, elimina y edita todos los metadatos de tus imágenes.
            Ver coordenadas GPS, limpiar sin pérdida de calidad, editar EXIF.
            100% en el navegador — tus fotos nunca salen de tu dispositivo.
          </p>
        </div>

        {/* Privacy banner */}
        <div className="mb-8 rounded-2xl border border-yellow-500/20 bg-yellow-500/5 px-5 py-4">
          <p className="mb-3 text-sm font-semibold text-yellow-300">
            ¿Sabías que tus fotos pueden contener tu dirección de casa?
          </p>
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 text-xs text-text-muted">
            <div className="flex items-start gap-2"><span>✅</span><span>Instagram, WhatsApp, Twitter/X → eliminan metadatos automáticamente</span></div>
            <div className="flex items-start gap-2"><span>🔴</span><span>Email adjunto → conserva TODOS los metadatos incluido el GPS</span></div>
            <div className="flex items-start gap-2"><span>🔴</span><span>Telegram (como archivo) → conserva los metadatos completos</span></div>
            <div className="flex items-start gap-2"><span>⚠️</span><span>Google Fotos / Drive → al exportar, el GPS va incluido</span></div>
          </div>
        </div>

        {/* Tool */}
        <div className="glass rounded-2xl border border-border/20 p-5 sm:p-8">
          <MetadataAnalyzer />
        </div>

        {/* How to use */}
        <div className="mt-12 glass rounded-2xl border border-border/20 p-6 sm:p-8">
          <h2 className="mb-6 text-2xl font-bold text-white">
            ¿Cómo usar el analizador de metadatos? / How to use?
          </h2>
          <ol className="space-y-5">
            {[
              {
                n: "1",
                t: "Carga tu imagen / Load your image",
                d: "Arrastra cualquier imagen (JPEG, PNG, WebP, HEIC, TIFF, AVIF) sobre la zona de carga o haz clic para seleccionarla. La imagen nunca abandona tu dispositivo: todo el procesamiento ocurre en tu navegador. / Drag any image onto the drop zone or click to select. The image never leaves your device.",
              },
              {
                n: "2",
                t: "Analiza los metadatos / Analyze metadata",
                d: "La pestaña 'Analizar' muestra el indicador de riesgo de privacidad (🔴 GPS encontrado / 🟡 datos dispositivo / 🟢 limpio) y todas las secciones: GPS, cámara, exposición, fechas, software, autor y datos IPTC. / The Analyze tab shows the privacy risk indicator and all metadata sections.",
              },
              {
                n: "3",
                t: "Limpia los metadatos / Clean metadata",
                d: "En la pestaña 'Limpiar' elige qué eliminar: todo (recomendado), solo el GPS o solo datos del dispositivo. Para JPEG la limpieza es completamente lossless — los píxeles no se tocan en ningún momento. / In the Clean tab choose what to remove. For JPEG it is completely lossless.",
              },
              {
                n: "4",
                t: "Edita los metadatos / Edit metadata",
                d: "La pestaña 'Editar' (solo JPEG) permite modificar GPS, fecha, cámara, autor y copyright. Los cambios se escriben sin recomprimir la imagen. / The Edit tab (JPEG only) lets you modify GPS, date, camera, author and copyright without re-encoding.",
              },
            ].map((s) => (
              <li key={s.n} className="flex gap-4">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">
                  {s.n}
                </span>
                <div>
                  <h3 className="mb-1 font-semibold text-white">{s.t}</h3>
                  <p className="text-sm leading-relaxed text-text-muted">{s.d}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        {/* FAQ */}
        <div className="mt-8 glass rounded-2xl border border-border/20 p-6 sm:p-8">
          <h2 className="mb-6 text-2xl font-bold text-white">
            Preguntas frecuentes / FAQ
          </h2>
          <div className="space-y-6">
            {[
              {
                q: "¿Qué son los metadatos EXIF y por qué son un riesgo de privacidad? / What is EXIF metadata?",
                a: "EXIF guarda información técnica dentro del archivo de imagen: fecha, modelo de cámara o smartphone, ajustes de exposición y, lo más sensible, coordenadas GPS con precisión de metros. Una foto tomada en casa y enviada por email puede revelar tu dirección exacta. / EXIF stores technical info inside the image: date, camera model, exposure settings and, most sensitive, GPS coordinates accurate to meters. A photo taken at home and sent by email can reveal your exact address.",
              },
              {
                q: "¿La limpieza JPEG es realmente sin pérdida? / Is JPEG cleaning truly lossless?",
                a: "Sí. La herramienta manipula directamente los segmentos binarios del archivo JPEG: localiza los segmentos APP1 (EXIF), APP13 (IPTC) y APP2 (XMP) y los elimina reconstruyendo el archivo sin ellos. El stream de datos de imagen (los píxeles comprimidos) no se toca en ningún momento. / Yes. The tool directly manipulates the JPEG binary segments, removing APP1 (EXIF), APP13 (IPTC) and APP2 (XMP) without touching the image data stream.",
              },
              {
                q: "¿Por qué el email sí conserva el GPS pero Instagram no? / Why does email preserve GPS but Instagram doesn't?",
                a: "Instagram procesa activamente las imágenes al subirlas: las reescala, recomprime y limpia sus metadatos. El email envía el archivo adjunto exactamente tal como está, sin ninguna modificación. Lo mismo con Telegram cuando envías como 'archivo' en lugar de 'foto'. / Instagram actively processes images on upload, recompressing and cleaning metadata. Email sends the file exactly as-is. Same with Telegram when sending as 'file' instead of 'photo'.",
              },
              {
                q: "¿Mis imágenes se envían a algún servidor? / Are my images sent to any server?",
                a: "No. Todo ocurre en tu navegador usando la librería exifr (lectura EXIF/GPS/IPTC/XMP) y manipulación binaria directa. Puedes desconectar Internet antes de usar la herramienta y funcionará exactamente igual. / No. Everything runs in your browser using the exifr library and direct binary manipulation. You can disconnect the Internet and it will work exactly the same.",
              },
              {
                q: "¿Cómo verifico que los metadatos han sido eliminados? / How do I verify metadata was removed?",
                a: "Después de descargar la imagen limpiada, vuelve a cargarla en esta misma herramienta. El indicador mostrará riesgo verde y cero secciones de metadatos si la eliminación fue exitosa. También puedes inspeccionar el JSON en bruto. / After downloading the cleaned image, reload it into this tool. The indicator will show green risk and zero metadata sections if removal was successful.",
              },
            ].map((item) => (
              <div key={item.q}>
                <h3 className="mb-2 font-semibold text-white">{item.q}</h3>
                <p className="text-sm leading-relaxed text-text-muted">{item.a}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Embed section */}
        <div className="mt-8 glass rounded-2xl border border-border/20 p-6 sm:p-8">
          <h2 className="mb-4 text-xl font-bold text-white">
            Incrusta en tu web / Embed on your website
          </h2>
          <p className="mb-4 text-sm text-text-muted">
            Integra este analizador de metadatos en cualquier página web con un simple iframe:
          </p>
          <pre className="overflow-x-auto rounded-lg bg-surface/80 p-4 text-xs text-text-muted">
            <code>{`<iframe
  src="${EMBED_URL}"
  width="100%"
  height="700"
  frameborder="0"
  loading="lazy"
  style="border-radius:12px"
  title="Metadata Analyzer — EXIF GPS IPTC"
></iframe>`}</code>
          </pre>
          <p className="mt-3 text-xs text-text-muted/60">
            Herramienta embebible gracias a <code className="text-primary/80">frame-ancestors *</code>.
            Sin cookies, sin tracking, 100% gratuita.
          </p>
        </div>

      </div>
    </main>
  );
}
