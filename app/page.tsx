import { Suspense } from "react";
import TVClient from "./TVClient";

export default function Page() {
  return (
    <Suspense fallback={<main style={{ minHeight: "100dvh", background: "#062a21" }} aria-busy="true" />}>
      <TVClient />
    </Suspense>
  );
}
