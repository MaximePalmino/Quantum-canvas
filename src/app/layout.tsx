import type { Metadata } from "next";
import "./globals.css";
import { TransitionOverlay } from "@/components/ui/TransitionOverlay";

export const metadata: Metadata = {
  title: "Quantum Canvas",
  description:
    "A real-time interactive quantum mechanics engine. Explore hydrogen atom wavefunctions solved live via the Time-Dependent Schrödinger Equation on the GPU.",
  keywords: ["quantum mechanics", "wavefunction", "WebGPU", "hydrogen", "physics simulation"],
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        {children}
        <TransitionOverlay />
      </body>
    </html>
  );
}
