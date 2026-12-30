/** @type {import('next').NextConfig} */
const nextConfig = {
  // Plain files: pages run in the browser and call the API in worker/, so hosting costs no server time.
  output: "export",
};

export default nextConfig;
