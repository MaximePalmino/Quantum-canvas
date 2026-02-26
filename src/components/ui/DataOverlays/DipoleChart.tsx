"use client";

import MiniChart from "./MiniChart";

interface Props {
  data: number[]; // ⟨z⟩ dipole moment in Bohr
}

export default function DipoleChart({ data }: Props) {
  return (
    <MiniChart
      data={data}
      label="⟨z⟩"
      unit="a₀"
      color="#00ffcc"
      width={200}
      height={60}
    />
  );
}
