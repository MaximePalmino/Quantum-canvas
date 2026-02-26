// ─────────────────────────────────────────────────────────────────────────────
// fft1d.wgsl — Cooley-Tukey iterative 1D FFT for N=64 complex points
//
// Each workgroup processes exactly ONE row of 64 complex numbers along a
// chosen axis (x=0, y=1, z=2) of the 3D wavefunction texture.
//
// Dispatch: (64, 64, 1) workgroups for axis=0 (each workgroup handles one YZ pair)
//           (64, 1, 64) for axis=1
//           (1, 64, 64) for axis=2
// Threads per workgroup: 64 (one per point along the transform axis)
//
// Algorithm: 6 butterfly stages (log2(64)=6), bit-reversal permutation,
//            Danielson-Lanczos butterfly with twiddle factors.
// ─────────────────────────────────────────────────────────────────────────────

struct Uniforms {
  axis:    u32,   // 0=X, 1=Y, 2=Z
  inverse: u32,   // 0=forward, 1=inverse
  N:       u32,   // grid size (64)
  _pad:    u32,
}

@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var psi_in:  texture_storage_3d<rg32float, read>;
@group(0) @binding(2) var psi_out: texture_storage_3d<rg32float, write>;

// Shared memory for one row of 64 complex values (Re, Im)
var<workgroup> s_re: array<f32, 64>;
var<workgroup> s_im: array<f32, 64>;

// ── Complex multiplication ───────────────────────────────────────────────────
fn cmul(a: vec2<f32>, b: vec2<f32>) -> vec2<f32> {
  return vec2<f32>(a.x*b.x - a.y*b.y, a.x*b.y + a.y*b.x);
}

// ── Twiddle factor W_N^k = exp(-2πi·k/N) (or +2πi for inverse) ──────────────
fn twiddle(k: u32, n: u32, inv: u32) -> vec2<f32> {
  let sign = select(-1.0, 1.0, inv == 1u);
  let angle = sign * 2.0 * 3.14159265358979323846 * f32(k) / f32(n);
  return vec2<f32>(cos(angle), sin(angle));
}

// ── Bit-reversal for N=64 (6 bits) ──────────────────────────────────────────
fn bitrev6(x: u32) -> u32 {
  var r = 0u;
  var tmp = x;
  for (var b = 0u; b < 6u; b++) {
    r = (r << 1u) | (tmp & 1u);
    tmp >>= 1u;
  }
  return r;
}

@compute @workgroup_size(64, 1, 1)
fn main(@builtin(global_invocation_id) gid: vec3<u32>,
        @builtin(local_invocation_id)  lid: vec3<u32>) {

  let N   = 64u;
  let tid = lid.x;   // thread index within workgroup = point index along axis

  // Determine 3D texture coordinates for this thread's element
  var coord: vec3<u32>;
  switch u.axis {
    case 0u: { coord = vec3<u32>(tid, gid.y, gid.z); }  // X-axis transform
    case 1u: { coord = vec3<u32>(gid.x, tid, gid.z); }  // Y-axis transform
    case 2u: { coord = vec3<u32>(gid.x, gid.y, tid); }  // Z-axis transform
    default: { coord = vec3<u32>(tid, gid.y, gid.z); }
  }

  // Load into shared memory with bit-reversal permutation
  let rev = bitrev6(tid);
  let v = textureLoad(psi_in, vec3<i32>(coord));
  s_re[rev] = v.r;
  s_im[rev] = v.g;
  workgroupBarrier();

  // ── Cooley-Tukey iterative butterfly (6 stages) ──────────────────────────
  var halfSize = 1u;
  for (var stage = 0u; stage < 6u; stage++) {
    let size     = halfSize << 1u;
    let groupIdx = tid / size;
    let buttIdx  = tid % size;

    if buttIdx < halfSize {
      let k = buttIdx;
      let j = groupIdx * size + k;
      let l = j + halfSize;

      let w = twiddle(k, size, u.inverse);

      let re_j = s_re[j];
      let im_j = s_im[j];
      let re_l = s_re[l];
      let im_l = s_im[l];

      let t = cmul(vec2<f32>(re_l, im_l), w);

      s_re[j] = re_j + t.x;
      s_im[j] = im_j + t.y;
      s_re[l] = re_j - t.x;
      s_im[l] = im_j - t.y;
    }
    workgroupBarrier();
    halfSize = halfSize << 1u;
  }

  // Normalise for inverse FFT (1/N factor)
  var re = s_re[tid];
  var im = s_im[tid];
  if u.inverse == 1u {
    let nf = f32(N);
    re /= nf;
    im /= nf;
  }

  // Write result back (coord is still valid — same position in 3D texture)
  textureStore(psi_out, vec3<i32>(coord), vec4<f32>(re, im, 0.0, 0.0));
}
