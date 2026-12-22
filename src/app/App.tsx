import { Analytics } from "@vercel/analytics/react";
import { StudioApp } from "./studio/StudioApp";

/**
 * "Studio" edition (branch studio-3d). The dark hub that `main` ships is
 * still in ./hub and ./grand, untouched and unimported here.
 */
export default function App() {
  return (
    <>
      <StudioApp />
      <Analytics />
    </>
  );
}
