// ─────────────────────────────────────────────────────────────────────────────
// raymarch.vert.glsl — passthrough vertex shader for fullscreen quad
// ─────────────────────────────────────────────────────────────────────────────

// RawShaderMaterial requires explicit attribute declarations
attribute vec3 position;

varying vec3 v_rayOrigin;
varying vec3 v_rayDir;

uniform mat4 modelMatrix;
uniform mat4 viewMatrix;
uniform mat4 projectionMatrix;
uniform vec3 cameraPosition;

void main() {
  // World-space position of the box vertex
  vec4 worldPos = modelMatrix * vec4(position, 1.0);

  // Ray from camera to this vertex
  v_rayOrigin = cameraPosition;
  v_rayDir    = worldPos.xyz - cameraPosition;

  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
