import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Syne } from "next/font/google";
import ThemeProvider from "./components/ThemeProvider";
import "./globals.css";

// Geist Sans — loaded from the local variable font files that Next.js ships
const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist-sans",
  weight: "100 900",
});

// Syne — fetched from Google Fonts at build time (headings / branding)
const syne = Syne({
  subsets: ["latin"],
  variable: "--font-syne",
  weight: ["400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: "SyncUp — Spontaneous, Hyper-Local Plans",
  description:
    "Post real-time activities and let nearby people join instantly. SyncUp is where spontaneous meetups happen.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${geistSans.variable} ${syne.variable} antialiased`}>
        {/* 
          attribute="data-theme" → next-themes writes data-theme="dark"|"light" on <html>
          Our CSS [data-theme="light"] selector uses this to swap all CSS variables.
          suppressHydrationWarning on <html> prevents React hydration mismatch 
          warnings (next-themes sets the attribute client-side before paint).
        */}
        <ThemeProvider attribute="data-theme" defaultTheme="dark" enableSystem={false}>
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
