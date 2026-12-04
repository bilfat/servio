"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function LegacyConfigurationRedirect() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/provider/profile?tab=kebijakan");
  }, [router]);
  return null;
}
