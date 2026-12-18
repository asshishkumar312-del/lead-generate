import { TopBar } from "./TopBar";

/** One quiet reading layout for help, contact and legal pages. */
export function InfoPage({ title, intro, children }: { title: string; intro?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <TopBar activeTab="info" />
      <main className="mx-auto w-full max-w-[720px] flex-1 px-4 pb-16 pt-8 sm:px-6 sm:pt-14">
        <h1 className="text-[30px] font-extrabold leading-tight tracking-[-0.03em] text-[#111216] sm:text-[40px]">{title}</h1>
        {intro ? <div className="info-text mt-3 text-[17px] leading-relaxed text-[#4B4F5C]">{intro}</div> : null}
        <div className="info-text mt-8">{children}</div>
      </main>
    </div>
  );
}
