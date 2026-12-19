import Link from "next/link";
import { Icon } from "./Icon";
import { SITE } from "@/lib/constants";

export function Brand({
  href = "/", className = "", transitionTypes,
}: { href?: string; className?: string; transitionTypes?: string[] }) {
  return (
    <Link href={href} transitionTypes={transitionTypes} className={`brand ${className}`}>
      <span className="brand-mark">
        <Icon name="hotel" size={21} />
      </span>
      <span>
        <span className="brand-name" style={{ display: "block" }}>{SITE.name}</span>
        <span className="brand-sub">{SITE.tagline}</span>
      </span>
    </Link>
  );
}
