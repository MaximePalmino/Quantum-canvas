import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  transpilePackages: [
    "three",
    "@react-three/fiber",
    "@react-three/drei",
  ],
  // Turbopack rule: treat .wgsl and .glsl/.vert/.frag as raw string imports
  turbopack: {
    resolveAlias: {
      // Turbopack PostCSS workers can resolve from the parent dir; pin tailwindcss explicitly.
      tailwindcss: path.resolve(__dirname, "node_modules/tailwindcss"),
    },
    rules: {
      "*.wgsl": {
        loaders: ["raw-loader"],
        as: "*.js",
      },
      "*.glsl": {
        loaders: ["raw-loader"],
        as: "*.js",
      },
      "*.vert": {
        loaders: ["raw-loader"],
        as: "*.js",
      },
      "*.frag": {
        loaders: ["raw-loader"],
        as: "*.js",
      },
    },
  },
  // Keep webpack config for `next build --webpack` if ever needed
  webpack(config) {
    config.module.rules.push(
      { test: /\.wgsl$/, type: "asset/source" },
      { test: /\.(glsl|vert|frag)$/, type: "asset/source" }
    );
    return config;
  },
};

export default nextConfig;
