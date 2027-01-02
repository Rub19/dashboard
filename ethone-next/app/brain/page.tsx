"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function FormerBrainPage() {
  const router = useRouter();
  useEffect(() => router.replace(`/helio/${window.location.search}`), [router]);
  return null;
}
