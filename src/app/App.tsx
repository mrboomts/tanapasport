import { Analytics } from "@vercel/analytics/react";
import { StudioApp } from "./studio/StudioApp";

/**
 * "Studio" edition: one scroll, with 3D sets for the work. The dark hub it
 * replaced is kept whole on the `full-3d` branch.
 */
export default function App() {
  return (
    <>
      <StudioApp />
      <Analytics />
    </>
  );
}
