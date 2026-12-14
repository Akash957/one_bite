import type { Metadata } from "next";
import { Toaster } from "sonner";
import { RESTORE_THEME } from "@/lib/theme-script";
import "@fontsource/barlow-condensed/latin-700.css";
import "@fontsource/barlow-condensed/latin-800.css";
import "@fontsource-variable/dm-sans";
import "./globals.css";

export const metadata: Metadata = {
  title: "One Bite",
  description: "One Bite restaurant in Amnour, Chapra, Bihar.",
  icons: { icon: "/brand-icon.svg" },
};
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://res.cloudinary.com" />
        <script dangerouslySetInnerHTML={{ __html: RESTORE_THEME }} />
      </head>
      <body suppressHydrationWarning>
        {children}
        <Toaster richColors position="bottom-right" closeButton />
      </body>
    </html>
  );
}
