"use client";

import dynamic from "next/dynamic";

const FunWorkspace = dynamic(
  () => import("@/components/canvas/FunWorkspace"),
  { ssr: false, loading: () => null }
);

export default function FunPage() {
  return (
    <main style={{ width: "100vw", height: "100vh", overflow: "hidden" }}>
      <FunWorkspace />
    </main>
  );
}
