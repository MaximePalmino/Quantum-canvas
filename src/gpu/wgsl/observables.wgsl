// ─────────────────────────────────────────────────────────────────────────────
// observables.wgsl — GPU-side partial reduction for quantum observables
//
// Computes per-Z-slice partial sums needed for:
//   ⟨z⟩  = Σ z_j · |ψ_j|²  /  Σ |ψ_j|²
//   ⟨V⟩  = Σ V(r_j) · |ψ_j|²       (Coulomb potential, soft-core)
//
// Each of the 64 workgroups handles one Z-slice.
// Outputs three arrays of 64 floats:
//   partial_zdip[k]  = Σ_{x,y}  z_k · |ψ(x,y,k)|²
//   partial_norm[k]  = Σ_{x,y}        |ψ(x,y,k)|²
//   partial_epot[k]  = Σ_{x,y} V(x,y,k) · |ψ(x,y,k)|²
//
// CPU completes the final sum:
//   ⟨z⟩ = Σ partial_zdip / Σ partial_norm
//   ⟨V⟩ = Σ partial_epot · dx³         (volume element applied on CPU)
//
// Note: kinetic energy ⟨T⟩ would need a k-space pass (Fourier of ψ).
// We approximate ⟨E⟩ ≈ ⟨V⟩/2 via the virial theorem for hydrogen bound states,
// which is exact at the eigen-energies: ⟨T⟩ = -⟨E⟩ = -⟨V⟩/2.
// => ⟨E⟩ = ⟨T⟩ + ⟨V⟩ ≈ ⟨V⟩/2   (virial, valid when wavefunction is nearly stationary)
//
// Dispatch: (64, 1, 1) workgroups of (1, 1, 1) — one thread per Z-slice
// ─────────────────────────────────────────────────────────────────────────────

struct Uniforms {
  halfL:      f32,   // L/2 in Bohr
  dx:         f32,
  softcore:   f32,   // soft-core radius r_c = 0.5·dx
  N:          u32,
}

@group(0) @binding(0) var<uniform>  u:            Uniforms;
@group(0) @binding(1) var           psi_tex:      texture_storage_3d<rg32float, read>;
@group(0) @binding(2) var<storage, read_write> partial_zdip: array<f32, 64>;
@group(0) @binding(3) var<storage, read_write> partial_norm: array<f32, 64>;
@group(0) @binding(4) var<storage, read_write> partial_epot: array<f32, 64>;

@compute @workgroup_size(1, 1, 1)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let k  = gid.x;
  let N  = u.N;
  if k >= N { return; }

  // Grid coordinates (box runs from -halfL to +halfL)
  let z = -u.halfL + f32(k) * u.dx;

  var sum_zdip = 0.0;
  var sum_norm = 0.0;
  var sum_epot = 0.0;

  for (var ix = 0u; ix < N; ix++) {
    let x = -u.halfL + f32(ix) * u.dx;
    for (var iy = 0u; iy < N; iy++) {
      let y = -u.halfL + f32(iy) * u.dx;

      let v = textureLoad(psi_tex, vec3<i32>(i32(ix), i32(iy), i32(k))).rg;
      let density = v.x*v.x + v.y*v.y;

      // Soft-core Coulomb: V(r) = -1 / max(r, r_c)
      let r = sqrt(x*x + y*y + z*z);
      let V = -1.0 / max(r, u.softcore);

      sum_zdip += z * density;
      sum_norm += density;
      sum_epot += V * density;
    }
  }

  partial_zdip[k] = sum_zdip;
  partial_norm[k] = sum_norm;
  partial_epot[k] = sum_epot;
}
