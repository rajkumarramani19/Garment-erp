/** @type {import('next').NextConfig} */
const nextConfig = {
  // this app shares a repository with another one, so name its own root
  outputFileTracingRoot: import.meta.dirname,
};

export default nextConfig;
