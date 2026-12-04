"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function LegacyTaxonomyRequestRedirect() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/provider/services?tab=usulan");
  }, [router]);
  return null;
}
