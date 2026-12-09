import { DeploymentUpdateNotice } from "@/components/layout/DeploymentUpdateNotice";
import type { Metadata } from "next";
import "./fonts/fonts.css";
import "@fontsource-variable/noto-sans-sc/wght.css";
import "./globals.css";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { Toaster } from "@/components/ui/sonner";
import { APP_BRAND } from "@/lib/branding";
import { GlobalInformationFeedbackLauncher } from "@/components/operations/GlobalInformationFeedbackLauncher";
import { OperationsProvider } from "@/components/operations/OperationsContext";
import { Suspense } from "react";
import { ThemeProvider } from "next-themes";
import { connection } from "next/server";
import { PublicRuntimeConfigProvider } from "@/components/layout/PublicRuntimeConfig";
import { publicApiDiscoveryLinks } from "@/lib/public-api/discovery";
import { publicApiEnabled } from "@/lib/public-api/instance";
import { readPublicRuntimeConfig, requireApplicationOrigin } from "@/lib/runtime/public-config";
import { readSiteBrand } from "@/lib/settings/branding";
import { readEffectiveTurnstileSiteKey } from "@/lib/settings/service";

const siteTheme = "dark";

const siteMetadata: Metadata = {
  title: {
    template: APP_BRAND.titleTemplate,
    default: APP_BRAND.name,
  },
  description: APP_BRAND.description,
  icons: {
    icon: [
      { url: "/brand/rivalhub/favicon-32-transparent.png", sizes: "32x32", type: "image/png" },
      { url: "/brand/rivalhub/icon-192-transparent.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [
      {
        url: "/brand/rivalhub/apple-touch-icon-transparent.png",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  },
};

export async function generateMetadata(): Promise<Metadata> {
  await connection();
  const brand = await readSiteBrand();
  return {
    ...siteMetadata,
    title: { template: brand.titleTemplate, default: brand.name },
    description: brand.description,
    icons: brand.logoPath
      ? { icon: [{ url: brand.logoPath }], apple: [{ url: brand.logoPath }] }
      : siteMetadata.icons,
    metadataBase: new URL(requireApplicationOrigin()),
  };
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" className={siteTheme} suppressHydrationWarning>
      <body className="antialiased min-h-screen flex flex-col">
        <Suspense fallback={null}>
          <PublicApiDiscoveryLinks />
        </Suspense>
        <ThemeProvider attribute="class" forcedTheme={siteTheme} enableSystem={false}>
          <OperationsProvider>
            <Header />
            <Suspense fallback={null}>
              <DeploymentUpdateNotice />
            </Suspense>
            <main className="flex-1">
              <Suspense fallback={null}>
                <RuntimeProviders>{children}</RuntimeProviders>
              </Suspense>
            </main>
            <Footer />
            <Suspense fallback={null}>
              <GlobalInformationFeedbackLauncher />
            </Suspense>
          </OperationsProvider>
          <Toaster richColors position="top-right" />
        </ThemeProvider>
      </body>
    </html>
  );
}

async function PublicApiDiscoveryLinks() {
  await connection();
  if (!publicApiEnabled()) return null;
  return (
    <>
      {publicApiDiscoveryLinks.map(({ rel, type, href }) => (
        <link key={rel} rel={rel} type={type} href={href} />
      ))}
    </>
  );
}

async function RuntimeProviders({ children }: { children: React.ReactNode }) {
  await connection();
  // The widget and the server-side verification must share one effective source.
  const turnstileSiteKey = await readEffectiveTurnstileSiteKey();
  return (
    <PublicRuntimeConfigProvider
      config={readPublicRuntimeConfig(process.env, turnstileSiteKey ?? "")}
    >
      {children}
    </PublicRuntimeConfigProvider>
  );
}
