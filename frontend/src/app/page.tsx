import { TopBar } from "@/components/TopBar";
import { MarketingLanding } from "@/components/MarketingLanding";

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F5]">
      <TopBar activeTab="home" />
      <main className="flex-1">
        <MarketingLanding />
      </main>
    </div>
  );
}
