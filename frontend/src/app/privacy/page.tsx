import type { Metadata } from "next";
import Link from "next/link";
import { CONTACT_EMAIL } from "@/components/Brand";
import { InfoPage } from "@/components/InfoPage";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "What Toolyconvert Leads stores about you and about the businesses it finds, and how to have it deleted.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <InfoPage title="Privacy policy" intro="What we store, why, and how to have it deleted. Last updated 19 December 2026.">
      <h2>When you have an account</h2>
      <ul>
        <li>Your name, business name and email address.</li>
        <li>Your password and recovery key, stored only in a scrambled form that we cannot read back.</li>
        <li>
          If you use Continue with Google: your name, email address and Google account ID. We use them only to sign you in.
          We cannot see your Google password, emails, contacts or files.
        </li>
        <li>Your searches, lists, notes, message drafts and Lead Watches.</li>
        <li>A log of actions such as sign-in, search and download, used to help you and to prevent misuse.</li>
      </ul>
      <p>Your lists are visible to you and to our own administrators. We do not sell them or show them to other customers.</p>

      <h2>When you search without an account</h2>
      <p>We store the search and a scrambled form of your internet address, so that each visitor gets one free search.</p>

      <h2>When you pay</h2>
      <p>
        Razorpay handles the payment. We receive the amount, the status and a payment ID, never your card, UPI or bank details.
      </p>

      <h2>On your device</h2>
      <p>
        Your browser keeps your sign-in and your last search, so you do not have to type them again. Logging out removes the
        sign-in. We use no advertising or tracking cookies.
      </p>

      <h2>Businesses in the results</h2>
      <p>
        We collect what a business has published: its name, address, phone, email, website, opening hours and social pages,
        and sometimes the name of an owner shown on its website. The sources are OpenStreetMap, Overture Maps and the
        business website. A
        business can ask us to <Link href="/remove-business">correct or remove its details</Link>.
      </p>

      <h2>Other services</h2>
      <p>
        The place and business type you search for are sent to public OpenStreetMap services to get results. Overture
        Maps files are read for the same area. Your name and email are not sent. Messages open in your own WhatsApp or email app, and we do not send them for you.
      </p>
      <p>
        The search page can fill in your city, and your browser asks you first. We use the position once and do not save
        it. City names come from <a href="https://www.geonames.org" rel="noopener">GeoNames</a> (CC BY 4.0).
      </p>

      <h2>See or delete your data</h2>
      <p>
        You can delete Lead Watches yourself. To get a copy of your data or delete your account, write to <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> from the
        email address of the account.
      </p>
    </InfoPage>
  );
}
