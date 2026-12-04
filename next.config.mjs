/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: [
    "@eco/module-finance",
    "@eco/module-accounting",
    "@eco/module-procurement",
    "@eco/module-sales",
    "@eco/module-inventory",
    "@eco/module-production-planning",
    "@eco/module-production",
    "@eco/shared",
    "@repo/ui"
  ]
};

export default nextConfig;
