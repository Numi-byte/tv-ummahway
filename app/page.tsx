import { Suspense } from "react";
import TVClient from "./TVClient";

export default function Page() {
  return (
    <Suspense fallback={<main style={{ minHeight: "100dvh", background: "#060a18" }} aria-busy="true" />}>
      <TVClient />
    </Suspense>
  );
}
