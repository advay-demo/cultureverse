import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Anton, IBM_Plex_Mono, Instrument_Serif, Space_Grotesk } from "next/font/google";
import { AudioPlayerProvider } from "@/components/audio-player";
import "./globals.css";
import "./app-pages.css";

const display = Anton({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-display",
});

const sans = Space_Grotesk({
  weight: ["400", "500", "600", "700"],
  subsets: ["latin"],
  variable: "--font-sans",
});

const serif = Instrument_Serif({
  weight: "400",
  style: ["normal", "italic"],
  subsets: ["latin"],
  variable: "--font-serif",
});

const mono = IBM_Plex_Mono({
  weight: ["400", "500", "600"],
  subsets: ["latin"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: "Cultureverse — A Living Cinema, Sound & Culture Archive",
  description:
    "Explore movies, TV shows, albums, songs, and creators through an interactive cosmic constellation graph and museum-grade editorial index.",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${display.variable} ${sans.variable} ${serif.variable} ${mono.variable}`}
    >
      <body>
        <AudioPlayerProvider>{children}</AudioPlayerProvider>
      </body>
    </html>
  );
}
