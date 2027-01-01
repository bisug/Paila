import type { Metadata, Viewport } from "next";
import { Lato } from "next/font/google";
import { Providers } from "./providers";
import "../styles.css";

const lato = Lato({
  subsets: ["latin"],
  weight: ["400", "700", "900"],
  variable: "--font-lato",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Paila | Every Journey Begins with a Step",
    template: "%s | Paila",
  },
  description: "Offline-first Nepal tourism for direct community travel.",
  openGraph: {
    title: "Paila | Every Journey Begins with a Step",
    description: "Offline-first Nepal tourism for direct community travel.",
    type: "website",
  },
  twitter: {
    card: "summary",
    title: "Paila | Every Journey Begins with a Step",
    description: "Offline-first Nepal tourism for direct community travel.",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#F9F8F6",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${lato.variable} bg-background font-sans antialiased`}
        suppressHydrationWarning
      >
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
