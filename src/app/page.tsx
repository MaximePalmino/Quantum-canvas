"use client";

import dynamic from "next/dynamic";

// Load the R3F canvas with ssr:false — Three.js requires browser APIs
const PeriodicTableScene = dynamic(
  () => import("@/components/canvas/PeriodicTableScene"),
  { ssr: false, loading: () => null }
);

export default function HomePage() {
  return (
    <main style={{ width: "100vw", height: "100vh", overflow: "hidden" }}>
      <PeriodicTableScene />
    </main>
  );
}
