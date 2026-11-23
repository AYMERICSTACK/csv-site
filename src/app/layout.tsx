import type { Metadata } from "next";
import { Suspense } from "react";
import { GoogleAnalytics } from "@next/third-parties/google";
import "./globals.css";
import "./tombola-design.css";
import "./tombola-projection-animation.css";
import "./tombola-mobile-v07.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { ToastProvider } from "@/components/ui/ToastProvider";
import FlashToastBridge from "@/components/ui/FlashToastBridge";
import BackToTopButton from "@/components/BackToTopButton";

export const metadata: Metadata = {
  title: "CS Viriat (CSV) — Club de football",
  description:
    "CS Viriat (CSV) : club structuré, formateur, dynamique et familial. Inscriptions, équipes, calendrier et partenaires.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="fr">
      <body
        suppressHydrationWarning
        className="min-h-screen bg-white text-neutral-900"
      >
        <ToastProvider>
          <Suspense fallback={null}>
            <FlashToastBridge />
          </Suspense>

          <Header />
          <main className="pt-16">{children}</main>
          <Footer />
          <BackToTopButton />
        </ToastProvider>
      </body>

      <GoogleAnalytics gaId="G-M1DTXTQ8Y5" />
    </html>
  );
}
