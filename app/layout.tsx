import MainLayout from "@/components/layout/MainLayout";
import { ThemeProvider } from "@/components/theme-provider";
import { ThemeInitializer } from "@/components/ThemeInitializer";
import { IdleTimerProvider } from "@/components/auth/IdleTimerProvider";
import { AppAlertProvider } from "@/components/ui/app-alert-provider";
import type { Metadata } from "next";
import { Geist, Geist_Mono, Newsreader } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  subsets: ["latin"],
  variable: "--font-geist-sans",
  display: "swap",
});

const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
  display: "swap",
});

const newsreader = Newsreader({
  subsets: ["latin"],
  variable: "--font-newsreader",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Arkanin v1.0",
  description: "Arkanin - Edutech Platform",
  icons: {
    icon: '/logo/arkanin.ico',
    apple: '/logo/arkanin-logo.png',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${newsreader.variable}`}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "(function(){try{var css=localStorage.getItem('palette-theme-css');if(css){var s=document.getElementById('palette-theme')||document.createElement('style');s.id='palette-theme';s.textContent=css;if(!s.parentNode)document.head.appendChild(s);}}catch(e){}})();",
          }}
        />
      </head>
      <body className="font-sans antialiased bg-background text-foreground">
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem
        >
          <ThemeInitializer />
          <AppAlertProvider />
          <IdleTimerProvider>
            <MainLayout>{children}</MainLayout>
          </IdleTimerProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
