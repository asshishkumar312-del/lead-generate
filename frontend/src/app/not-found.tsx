import type { Metadata } from "next";
import Link from "next/link";
import { InfoPage } from "@/components/InfoPage";

export const metadata: Metadata = { title: "Page not found", robots: { index: false } };

export default function NotFound() {
  return (
    <InfoPage title="This page does not exist" intro="The link may be old or have a typing mistake.">
      <p>You can go to one of these instead:</p>
      <ul>
        <li><Link href="/workspace">Find leads</Link></li>
        <li><Link href="/runs">Your saved lists</Link></li>
        <li><Link href="/help">Help</Link></li>
      </ul>
    </InfoPage>
  );
}
