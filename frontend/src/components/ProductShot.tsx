export function ProductShot({ id, alt, eager = false }: { id: string; alt: string; eager?: boolean }) {
  return (
    <figure>
      <picture>
        <source media="(max-width: 639px)" srcSet={`/images/product/${id}-phone.webp`} width={750} height={1040} />
        <img
          src={`/images/product/${id}.webp`}
          alt={alt}
          width={2000}
          height={1250}
          loading={eager ? "eager" : "lazy"}
          className="h-auto w-full rounded-2xl border border-[#D5D1C5] bg-white"
        />
      </picture>
      <figcaption className="mt-2 text-[13.5px] text-[#4B4F5C]">The real app, with made-up businesses.</figcaption>
    </figure>
  );
}
