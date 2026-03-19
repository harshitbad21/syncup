"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";
import type { ComponentProps } from "react";

/**
 * Thin client-side wrapper around next-themes ThemeProvider.
 * We need this because layout.tsx is a Server Component and can't
 * contain "use client" itself — so we isolate the client boundary here.
 */
export default function ThemeProvider({
  children,
  ...props
}: ComponentProps<typeof NextThemesProvider>) {
  return <NextThemesProvider {...props}>{children}</NextThemesProvider>;
}
