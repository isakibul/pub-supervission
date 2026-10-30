import Image from "next/image";
import Link from "next/link";

export default function BrandLogo({ href = "/", className = "" }) {
  return (
    <Link href={href} aria-label="PUBSupervise home" className={`inline-flex h-12 shrink-0 items-center gap-2.5 ${className}`}>
      <Image src="/brand/pubSuperviseLogo.svg" alt="" aria-hidden="true" width={40} height={40} priority className="size-10 shrink-0" />
      <span className="text-xl font-bold tracking-tight text-text-primary max-[480px]:text-lg">PUBSupervise</span>
    </Link>
  );
}
