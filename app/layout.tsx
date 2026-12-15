import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import ThemeProvider from "./components/ThemeProvider";
import AppChrome from "./components/AppChrome";
import { AuthProvider } from "./lib/auth-context";
import "./globals.css";

const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist-sans",
  weight: "100 900",
});

// Self-hosted (OFL) so builds never depend on reaching Google Fonts.
const fraunces = localFont({
  src: "./fonts/Fraunces-VF.woff2",
  variable: "--font-fraunces",
  weight: "100 900",
  display: "swap",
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
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5ede2" },
    { media: "(prefers-color-scheme: dark)", color: "#16110d" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${geistSans.variable} ${fraunces.variable} antialiased`}>
        <ThemeProvider attribute="data-theme" defaultTheme="light" enableSystem={false}>
          {/* AuthProvider sits inside ThemeProvider so auth UI can use theme tokens */}
          <AuthProvider>
            {children}
            {/* Bottom nav lives here, not in each page, so it never remounts
                or flickers while navigating between tabs. */}
            <AppChrome />
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
