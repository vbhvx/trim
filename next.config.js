/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  async rewrites() {
    // The landing page is the front door; its buttons open /dashboard.
    // The standard public pages are static siblings of the landing, served at clean URLs.
    const pages = ["explore", "pricing", "docs", "about", "contact"].map((page) => ({
      source: `/${page}`,
      destination: `/landing/${page}.html`,
    }));
    return { beforeFiles: [{ source: "/", destination: "/landing/index.html" }, ...pages] };
  },
  typescript: {
    ignoreBuildErrors: false,
  },
};

module.exports = nextConfig;
