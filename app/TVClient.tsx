"use client";

import { useSearchParams } from "next/navigation";
import Display from "./Display";
import Picker from "./Picker";

export default function TVClient() {
  const params = useSearchParams();
  const masjidId = params.get("masjid");

  // Without a masjid in the address, show the picker.
  if (!masjidId) return <Picker />;

  return <Display masjidId={masjidId} langParam={params.get("lang")} tzParam={params.get("tz")} skyParam={params.get("sky")} />;
}
