import { notFound } from "next/navigation";
import { NarrationSync } from "./narration-sync";

export const metadata = { title: "Narration sync (dev)", robots: { index: false, follow: false } };

export default function Page() {
  if (process.env.NODE_ENV === "production") notFound();
  return <NarrationSync />;
}
