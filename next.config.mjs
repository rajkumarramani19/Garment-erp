/** @type {import('next').NextConfig} */
const nextConfig = {
  // Plain files: the browser talks to Supabase directly, so hosting needs no server.
  output: "export",
};

// These are compiled into the app, so a build without them would only fail later, on people's phones.
for (const name of ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY"]) {
  if (!process.env[name]) throw new Error(`${name} is not set. Add it to the build variables or .env.local.`);
}

export default nextConfig;
