import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Create a free account: 25 lead credits",
  description: "Sign up free and get 25 lead credits to find local businesses with public phones and emails. No card needed.",
  alternates: { canonical: "/register" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
