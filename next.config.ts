import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactCompiler: true,
  poweredByHeader: false,
  devIndicators: false,
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "image.tmdb.org", pathname: "/t/p/w780/**", search: "" },
      { protocol: "https", hostname: "image.tmdb.org", pathname: "/t/p/w185/**", search: "" },
    ],
  },
};

export default nextConfig;
