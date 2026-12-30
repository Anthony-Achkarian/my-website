import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Removed static export to support Next.js API routes on Vercel

  // Quantum Computers and Data Centers were merged into Photonic Chips;
  // keep old links and search results working.
  async redirects() {
    return [
      // One address for the site, so carts (kept per address in the browser)
      // and sign-in cookies don't split between www and the bare domain.
      // API routes are left alone so webhooks pointed at www keep working.
      {
        source: "/:path((?!api/).*)",
        has: [{ type: "host", value: "www.arkindustriestech.com" }],
        destination: "https://arkindustriestech.com/:path",
        permanent: true,
      },
      { source: "/quantum", destination: "/photonics", permanent: true },
      { source: "/data-centers", destination: "/photonics", permanent: true },
      // The simulator now lives on the Photonic Chips page.
      { source: "/photonics/simulator", destination: "/photonics", permanent: true },
      // Axiom is the photonic chip now; for a few days it was the software's name.
      { source: "/axiom", destination: "/photonics", permanent: false },
      // Names the billing software had for a day, before it was Atto.
      { source: "/arkwright", destination: "/atto", permanent: false },
      { source: "/claimeon", destination: "/atto", permanent: false },
      { source: "/axiosi", destination: "/atto", permanent: false },
    ];
  },
};

export default nextConfig;
