import type { Metadata, Viewport } from "next";
import "./globals.css";
import { CRMProvider } from "@/context/CRMContext";
import { AppShell } from "@/components/AppShell";

export const metadata: Metadata = {
  title: "Energia CRM System",
  description:
    "Cloud B2B Sales, Field Visits, Forecast, Material Demand & Payment Follow-up CRM (SAR)",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Energia CRM",
  },
  icons: {
    icon: "/icon.svg",
    apple: "/icon.svg",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: "#17365d",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <CRMProvider>
          <AppShell>{children}</AppShell>
        </CRMProvider>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              if ('serviceWorker' in navigator) {
                window.addEventListener('load', () => {
                  navigator.serviceWorker.register('/sw.js').catch(() => {});
                });
              }
            `,
          }}
        />
      </body>
    </html>
  );
}
