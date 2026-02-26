"use client";

import dynamic from "next/dynamic";

const QuantumWorkspace = dynamic(
  () => import("@/components/canvas/QuantumWorkspace"),
  { ssr: false, loading: () => null }
);

export default function HydrogenPage() {
  return (
    <main style={{ width: "100vw", height: "100vh", overflow: "hidden" }}>
      <QuantumWorkspace />
    </main>
  );
}
