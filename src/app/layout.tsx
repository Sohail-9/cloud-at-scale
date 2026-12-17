import { ProgressProvider } from "@/lib/progress";
import type { Metadata } from "next";
import { Inter, Space_Grotesk, JetBrains_Mono, Instrument_Serif } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import PlatformNavbar from "@/components/platform/Navbar";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-space-grotesk",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  variable: "--font-instrument-serif",
  display: "swap",
  weight: "400",
  style: ["normal", "italic"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://cloud-at-scale.vercel.app"),
  title: "Cloud at Scale | Interactive Visual Cloud Engineering",
  description:
    "Learn 26 core cloud engineering concepts across 6 modules through step-by-step animated diagrams: VPCs, Kubernetes, S3, IAM, Terraform, and multi-region architectures.",
  keywords: [
    "cloud engineering",
    "system design",
    "aws vpc",
    "kubernetes scheduling",
    "s3 internals",
    "iam policy",
    "terraform state",
  ],
  openGraph: {
    title: "Cloud at Scale | Interactive Visual Cloud Engineering",
    description:
      "26 interactive cloud engineering lessons, production blueprints, cheatsheets, and scenario practice.",
    url: "https://cloud-at-scale.vercel.app",
    siteName: "Cloud at Scale",
    images: [{ url: "/og.jpg", width: 1200, height: 675, alt: "Cloud at Scale" }],
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Cloud at Scale | Interactive Visual Cloud Engineering",
    description:
      "26 interactive cloud engineering lessons, production blueprints, cheatsheets, and scenario practice.",
    images: ["/og.jpg"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="scroll-smooth" suppressHydrationWarning>
      <body
        suppressHydrationWarning
        className={`${inter.variable} ${spaceGrotesk.variable} ${jetbrainsMono.variable} ${instrumentSerif.variable} antialiased min-h-screen bg-[#f4f1ea] text-[#241e38] font-sans`}
      >
        <ProgressProvider>
          <PlatformNavbar />
          <main className="min-h-[calc(100vh-7rem)]">{children}</main>
        </ProgressProvider>
        <footer className="mt-4 pb-4 px-4 sm:px-6 lg:px-8">
          <div className="clay-panel w-full px-5 py-2.5 flex items-center justify-center sm:justify-start text-[11px] text-[#595075]">
            <div>
              <span className="font-bold text-[#241e38]">CloudScale</span> — Visual Cloud
              Engineering (6 Modules · 26 Interactive Lessons)
            </div>
          </div>
        </footer>
        <Analytics />
      </body>
    </html>
  );
}
