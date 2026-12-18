import Image from "next/image";
import { cn } from "@/lib/utils";
import { siteConfig } from "@/config/site.config";

type LogoProps = {
  /** mark = icon only · wordmark = name text · full = icon + name (or `logo.full` image) */
  variant?: "mark" | "wordmark" | "full";
  /** icon/mark pixel size */
  size?: number;
  showTagline?: boolean;
  tagline?: string;
  className?: string;
  priority?: boolean;
};

export function Wordmark({
  className,
  as: Tag = "span",
}: {
  className?: string;
  as?: "span" | "h1" | "p";
}) {
  return (
    <Tag
      className={cn(
        "inline-flex items-center font-display font-extrabold tracking-tight text-primary leading-none",
        className,
      )}
    >
      {siteConfig.name}
    </Tag>
  );
}

export function LogoMark({
  size = 40,
  className,
  priority = false,
}: {
  size?: number;
  className?: string;
  priority?: boolean;
}) {
  return (
    <Image
      src={siteConfig.logo.mark}
      alt={siteConfig.name}
      width={size}
      height={size}
      priority={priority}
      unoptimized
      className={cn("object-contain flex-shrink-0 bg-transparent", className)}
    />
  );
}

export default function Logo({
  variant = "full",
  size = 40,
  showTagline = false,
  tagline = siteConfig.tagline,
  className,
  priority = false,
}: LogoProps) {
  if (variant === "mark") {
    return <LogoMark size={size} className={className} priority={priority} />;
  }

  if (variant === "wordmark") {
    return <Wordmark className={className} />;
  }

  if (siteConfig.logo.full) {
    return (
      <span className={cn("inline-flex flex-col items-center gap-1", className)}>
        <Image
          src={siteConfig.logo.full}
          alt={siteConfig.name}
          width={Math.round(size * 1.15)}
          height={size}
          priority={priority}
          unoptimized
          className="object-contain bg-transparent"
          style={{ height: size, width: "auto" }}
        />
        {showTagline && (
          <span className="text-xs text-muted-foreground leading-tight truncate">{tagline}</span>
        )}
      </span>
    );
  }

  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <LogoMark size={size} priority={priority} />
      <span className="flex flex-col min-w-0">
        <Wordmark className="text-base sm:text-lg" />
        {showTagline && (
          <span className="text-xs text-muted-foreground leading-tight truncate">
            {tagline}
          </span>
        )}
      </span>
    </span>
  );
}
