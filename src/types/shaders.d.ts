// Type declarations for shader file imports
declare module "*.wgsl" {
  const src: string;
  export default src;
}

declare module "*.glsl" {
  const src: string;
  export default src;
}

declare module "*.vert.glsl" {
  const src: string;
  export default src;
}

declare module "*.frag.glsl" {
  const src: string;
  export default src;
}
