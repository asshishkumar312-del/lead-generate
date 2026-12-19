import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Create a free account: 5 free leads",
  description: "Sign up free and get 5 free leads to find local businesses with public phones and emails. No card needed.",
  alternates: { canonical: "/register" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
