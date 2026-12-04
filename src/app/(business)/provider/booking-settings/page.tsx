"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function LegacyBookingSettingsRedirect() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/provider/profile?tab=jadwal");
  }, [router]);
  return null;
}
