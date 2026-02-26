// ─────────────────────────────────────────────────────────────────────────────
// potentialHalf.wgsl — Half-step potential operator in position space
//
// Applies:  ψ_out(r) = ψ_in(r) · exp(-i · V(r,t) · Δt/2)
//
// where V(r,t) = V_coulomb(r) + V_laser(r,t)
//   V_coulomb = -1 / max(r, softcore)     [Hartree atomic units]
//   V_laser   = E₀ · z · cos(ω·t)        [linear polarization]
//             = E₀ · (x·cos(ωt) + y·sin(ωt))  [circular polarization]
//
// Dispatch: (8, 8, 8) workgroups of (8, 8, 8) threads → covers 64³ grid
// ─────────────────────────────────────────────────────────────────────────────

struct Uniforms {
  dt:          f32,
  time:        f32,
  omega:       f32,
  amplitude:   f32,
  polarization: u32, // 0=linear, 1=circular
  L:           f32,  // box half-size in Bohr (20.0)
  dx:          f32,  // grid spacing (0.625)
  softcore:    f32,  // Coulomb softcore cutoff
  N:           u32,  // grid size (64)
  _pad0: u32, _pad1: u32, _pad2: u32,
}

@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var psi_in:  texture_storage_3d<rg32float, read>;
@group(0) @binding(2) var psi_out: texture_storage_3d<rg32float, write>;

fn cmul(a: vec2<f32>, b: vec2<f32>) -> vec2<f32> {
  return vec2<f32>(a.x*b.x - a.y*b.y, a.x*b.y + a.y*b.x);
}

// exp(-i·θ) = cos(θ) - i·sin(θ) → stored as (cos θ, -sin θ)
fn exp_neg_i(theta: f32) -> vec2<f32> {
  return vec2<f32>(cos(theta), -sin(theta));
}

@compute @workgroup_size(8, 8, 8)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let N = u.N;
  if gid.x >= N || gid.y >= N || gid.z >= N { return; }

  // Grid coordinates in Bohr radii (centred at origin)
  let x = -u.L + f32(gid.x) * u.dx;
  let y = -u.L + f32(gid.y) * u.dx;
  let z = -u.L + f32(gid.z) * u.dx;
  let r = sqrt(x*x + y*y + z*z);

  // Soft-core Coulomb potential
  let r_safe = max(r, u.softcore);
  var V = -1.0 / r_safe;

  // Laser field (dipole approximation)
  if u.amplitude > 0.0 {
    if u.polarization == 0u {
      // Linear: E₀ · z · cos(ωt)
      V += u.amplitude * z * cos(u.omega * u.time);
    } else {
      // Circular: E₀ · (x·cos(ωt) + y·sin(ωt))
      V += u.amplitude * (x * cos(u.omega * u.time) + y * sin(u.omega * u.time));
    }
  }

  // Load ψ
  let coord = vec3<i32>(gid);
  let psi = textureLoad(psi_in, coord).rg;

  // Apply half-step: ψ *= exp(-i·V·dt/2)
  let phase = V * u.dt * 0.5;
  let propagator = exp_neg_i(phase);
  let psi_new = cmul(psi, propagator);

  textureStore(psi_out, coord, vec4<f32>(psi_new.x, psi_new.y, 0.0, 0.0));
}
