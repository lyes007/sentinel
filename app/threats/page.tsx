import type { Metadata } from "next";
import { ThreatsView } from "@/components/views/threats";

export const metadata: Metadata = { title: "Threats" };

export default function Page() {
  return <ThreatsView />;
}
