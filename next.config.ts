import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Page transitions between the home screen and the drills (React <ViewTransition>).
    viewTransition: true,
  },
};

export default nextConfig;
