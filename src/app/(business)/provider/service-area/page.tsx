"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function LegacyServiceAreaRedirect() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/provider/profile?tab=area");
  }, [router]);
  return null;
}
