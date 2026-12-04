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
import { readPublicRuntimeConfig, requireApplicationOrigin } from "@/lib/runtime/public-config";
import { assertPreviewAuthEnvironment, isPreview } from "@/lib/runtime/preview";
import { readPreviewMirrorIdentity } from "@/lib/preview/mirror-state";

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
  return { ...siteMetadata, metadataBase: new URL(requireApplicationOrigin()) };
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" className={siteTheme} suppressHydrationWarning>
      <body className="antialiased min-h-screen flex flex-col">
        <ThemeProvider attribute="class" forcedTheme={siteTheme} enableSystem={false}>
          <OperationsProvider>
            <Suspense fallback={null}>
              <PreviewMirrorBanner />
            </Suspense>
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

async function PreviewMirrorBanner() {
  if (!isPreview()) return null;
  await connection();
  const mirror = await readPreviewMirrorIdentity();
  return (
    <aside className="border-b border-border bg-muted px-4 py-2 text-center text-xs text-muted-foreground">
      <span className="font-mono">PR PREVIEW / DEV MIRROR</span> · source{" "}
      {mirror?.sourceTag ?? "unknown"} · refreshed{" "}
      {mirror?.refreshedAt.toLocaleString("zh-CN") ?? "unknown"}
    </aside>
  );
}

async function RuntimeProviders({ children }: { children: React.ReactNode }) {
  await connection();
  assertPreviewAuthEnvironment();
  return (
    <PublicRuntimeConfigProvider config={readPublicRuntimeConfig(process.env)}>
      {children}
    </PublicRuntimeConfigProvider>
  );
}
