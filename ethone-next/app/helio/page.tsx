import type { Metadata } from "next";
import Helio from "@/components/helio/Helio";

export const metadata: Metadata = { title: "Hélio" };

export default function HelioPage() {
  return <Helio />;
}
