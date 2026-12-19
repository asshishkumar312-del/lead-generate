/* eslint-disable @next/next/no-img-element -- already sized WebP files */

/** The real app: laptop screen with the phone screen in front. Phones only get the phone screen. */
export function ProductShot({ id, alt, eager = false, flip = false }: { id: string; alt: string; eager?: boolean; flip?: boolean }) {
  const loading = eager ? "eager" : "lazy";
  return (
    <figure className="relative sm:pb-10">
      <div className={`overflow-hidden rounded-[18px] bg-[#06281E] p-1.5 max-sm:hidden lg:p-2 ${flip ? "ml-12 lg:ml-20" : "mr-12 lg:mr-20"}`}>
        <div className="flex gap-1.5 px-2 pb-2 pt-1" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <span key={i} className="h-2.5 w-2.5 rounded-full bg-white/25" />
          ))}
        </div>
        <img src={`/images/product/${id}.webp`} alt={alt} width={2000} height={1250} loading={loading} className="h-auto w-full rounded-xl" />
      </div>
      <div
        className={`mx-auto w-full max-w-[330px] overflow-hidden rounded-[30px] bg-[#111216] p-2 shadow-[0_30px_60px_-20px_rgba(6,40,30,.55)] sm:absolute sm:bottom-0 sm:w-[24%] sm:rounded-[22px] sm:p-1.5 ${flip ? "sm:left-0" : "sm:right-0"}`}
      >
        <img src={`/images/product/${id}-phone.webp`} alt="" width={750} height={1040} loading={loading} className="h-auto w-full rounded-[23px] sm:rounded-[17px]" />
      </div>
    </figure>
  );
}
