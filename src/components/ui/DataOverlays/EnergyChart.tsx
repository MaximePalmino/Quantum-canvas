"use client";

import MiniChart from "./MiniChart";

interface Props {
  data: number[]; // energy values in Hartree
}

export default function EnergyChart({ data }: Props) {
  return (
    <MiniChart
      data={data}
      label="⟨E⟩"
      unit="Ha"
      color="#1e90ff"
      width={200}
      height={60}
    />
  );
}
