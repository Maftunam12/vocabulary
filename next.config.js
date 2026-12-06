/** @type {import('next').NextConfig} */
module.exports = {
  // Do not fail `npm run build` because ESLint is not set up (beginner-friendly).
  eslint: { ignoreDuringBuilds: true },
  experimental: {
    // These packages are loaded by Node at runtime instead of being bundled.
    serverComponentsExternalPackages: ["better-sqlite3", "pdfjs-dist", "mammoth"],
  },
};
