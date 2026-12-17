import { Suspense } from "react";
import { IntakeWorkbench } from "@/components/IntakeWorkbench";
import { TopBar } from "@/components/TopBar";

export default function WorkspacePage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F5] light-grid">
      <TopBar activeTab="workspace" />
      <main className="flex-1">
        <Suspense
          fallback={
            <div className="mx-auto max-w-[1320px] px-4 py-16 font-mono text-[13px] text-[#4B4F5C]">
              Loading Lead Studio...
            </div>
          }
        >
          <IntakeWorkbench />
        </Suspense>
      </main>
    </div>
  );
}
