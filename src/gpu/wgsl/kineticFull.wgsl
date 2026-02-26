// ─────────────────────────────────────────────────────────────────────────────
// kineticFull.wgsl — Full-step kinetic operator in momentum (k) space
//
// Applies:  ψ̃_out(k) = ψ̃_in(k) · exp(-i · k²·Δt/2)
//
// where k² = kx² + ky² + kz²
// k-space coordinates use natural FFT ordering (no fftshift needed):
//   k_i = 2π·i/L       for i < N/2
//   k_i = 2π·(i-N)/L   for i ≥ N/2
//
// Dispatch: (8, 8, 8) workgroups of (8, 8, 8) threads → 64³ grid
// ─────────────────────────────────────────────────────────────────────────────

struct Uniforms {
  dt: f32,
  L:  f32,  // box size in Bohr (40.0)
  N:  u32,  // grid size (64)
  _pad: u32,
}

@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var psi_in:  texture_storage_3d<rg32float, read>;
@group(0) @binding(2) var psi_out: texture_storage_3d<rg32float, write>;

fn cmul(a: vec2<f32>, b: vec2<f32>) -> vec2<f32> {
  return vec2<f32>(a.x*b.x - a.y*b.y, a.x*b.y + a.y*b.x);
}

fn exp_neg_i(theta: f32) -> vec2<f32> {
  return vec2<f32>(cos(theta), -sin(theta));
}

// Natural FFT k-coordinate for index i
fn k_coord(i: u32, N: u32, L: f32) -> f32 {
  let half = N / 2u;
  let twopi = 6.28318530717958647692;
  if i < half {
    return twopi * f32(i) / L;
  } else {
    return twopi * f32(i32(i) - i32(N)) / L;
  }
}

@compute @workgroup_size(8, 8, 8)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let N = u.N;
  if gid.x >= N || gid.y >= N || gid.z >= N { return; }

  let kx = k_coord(gid.x, N, u.L);
  let ky = k_coord(gid.y, N, u.L);
  let kz = k_coord(gid.z, N, u.L);
  let k2 = kx*kx + ky*ky + kz*kz;

  let coord = vec3<i32>(gid);
  let psi = textureLoad(psi_in, coord).rg;

  // Full kinetic step: exp(-i·k²·dt/2)
  let phase = k2 * u.dt * 0.5;
  let propagator = exp_neg_i(phase);
  let psi_new = cmul(psi, propagator);

  textureStore(psi_out, coord, vec4<f32>(psi_new.x, psi_new.y, 0.0, 0.0));
}
