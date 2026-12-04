"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function LegacyWarrantyRequestsRedirect() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/provider/warranty?tab=klaim");
  }, [router]);
  return null;
}
