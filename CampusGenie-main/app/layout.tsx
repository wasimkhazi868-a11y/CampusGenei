import type { Metadata } from "next";
import { Inter, Instrument_Serif } from "next/font/google";
import { AuthProvider } from "@/components/AuthProvider";
import { ConversationsProvider } from "@/components/ConversationsProvider";
import { LanguageProvider } from "@/components/LanguageProvider";
import { SignInModal } from "@/components/SignInModal";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const instrumentSerif = Instrument_Serif({
  variable: "--font-instrument-serif",
  subsets: ["latin"],
  weight: ["400"],
  style: ["italic"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "CampusGenie — KLE Society's College of BCA, Gokak",
  description:
    "AI campus assistant interface for KLE Society's College of BCA, Gokak. Stage 1 preview using SAMPLE data only.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${instrumentSerif.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-black text-white selection:bg-white/20 selection:text-white">
        <div className="ambient-bg" aria-hidden="true" />
        <div className="grain" aria-hidden="true" />
        <LanguageProvider>
          <AuthProvider>
            <ConversationsProvider>
              <div className="relative z-10 min-h-dvh">{children}</div>
              <SignInModal />
            </ConversationsProvider>
          </AuthProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
