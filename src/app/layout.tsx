import type { Metadata } from "next";
import "./globals.css";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://miguelacm.es/tools/metadata-analyzer";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Analizador de Metadatos EXIF GPS Online Gratis",
    template: "%s | Metadata Analyzer",
  },
  description:
    "Analiza, elimina y edita metadatos EXIF, GPS, IPTC y XMP de imágenes. Ver coordenadas GPS, borrar metadatos sin pérdida de calidad. 100% en el navegador, sin registro.",
  keywords: [
    "analizador metadatos exif online",
    "eliminar metadatos imagen online",
    "quitar gps foto gratis",
    "exif viewer online",
    "borrar metadatos jpeg gratis",
    "metadata remover image",
    "exif gps remover",
    "limpiar metadatos foto",
    "ver exif imagen",
    "metadata analyzer free",
  ],
  authors: [{ name: "Miguel Ángel Colorado Marin", url: "https://miguelacm.es" }],
  creator: "Miguel Ángel Colorado Marin",
  openGraph: {
    title: "Analizador de Metadatos EXIF GPS Online Gratis",
    description:
      "Analiza, elimina y edita metadatos EXIF, GPS, IPTC y XMP de imágenes. Lossless. Sin registro. Por MACM.",
    url: SITE_URL,
    siteName: "Metadata Analyzer — MACM",
    type: "website",
    locale: "es_ES",
  },
  twitter: {
    card: "summary_large_image",
    title: "Analizador de Metadatos EXIF GPS Online Gratis",
    description: "Analiza, limpia y edita metadatos de imágenes. Sin registro. Por MACM · miguelacm.es",
  },
  robots: { index: true, follow: true },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <head>
        <link rel="author" href="https://miguelacm.es" />
        <meta name="author" content="Miguel Ángel Colorado Marin" />
        <meta name="copyright" content="Miguel Ángel Colorado Marin — miguelacm.es" />
      </head>
      <body className="antialiased">
        {children}
        <footer className="pb-8 text-center text-xs text-text-muted/40">
          ⚡ por{" "}
          <a
            href="https://miguelacm.es"
            target="_blank"
            rel="noopener noreferrer"
            className="text-text-muted/60 transition-colors hover:text-text-muted underline-offset-2 hover:underline"
          >
            MACM · miguelacm.es
          </a>
          {" · "}
          <a
            href="https://github.com/m-a-c-m/MetadataAnalyzer"
            target="_blank"
            rel="noopener noreferrer"
            className="text-text-muted/60 transition-colors hover:text-text-muted underline-offset-2 hover:underline"
          >
            Código abierto
          </a>
        </footer>
      </body>
    </html>
  );
}
