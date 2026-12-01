import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/common/ThemeProvider";
import { ThemeSwitcherModal } from "@/components/common/ThemeSwitcherModal";
import { ThemeFloatingButton } from "@/components/common/ThemeFloatingButton";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "VECTORA DIGITAL — ERP & CRM",
  description: "Plateforme unifiée ERP, CRM, Opérations, Finance & RH pour Vectora Digital",
  applicationName: "VECTORA DIGITAL",
  appleWebApp: {
    capable: true,
    title: "VECTORA DIGITAL",
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    shortcut: "/favicon.ico",
    apple: "/apple-icon.png",
  },
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: "#080b11",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="fr"
      className={`${geistSans.variable} ${geistMono.variable} light h-full antialiased`}
      data-theme="light"
      data-theme-mode="light"
      suppressHydrationWarning
    >
      <head>
        <link rel="icon" href="/favicon.ico" sizes="any" />
        <link rel="apple-touch-icon" href="/apple-icon.png" />
        <link rel="manifest" href="/manifest.json" />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var saved = localStorage.getItem('boostera-theme') || 'light';
                  if (saved !== 'light' && saved !== 'dark' && saved !== 'glass') {
                    saved = 'light';
                  }
                  document.documentElement.setAttribute('data-theme', saved);
                  document.documentElement.setAttribute('data-theme-mode', saved);
                  document.documentElement.classList.remove('light', 'dark', 'glass');
                  document.documentElement.classList.add(saved);
                  if (saved === 'light') {
                    document.documentElement.classList.remove('dark');
                  } else {
                    document.documentElement.classList.add('dark');
                  }
                } catch(e) {}
              })();
            `,
          }}
        />
      </head>
      <body className="min-h-full bg-neutral-950 text-neutral-100 font-sans theme-transition">
        <ThemeProvider>
          <ThemeSwitcherModal />
          <ThemeFloatingButton />
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}

