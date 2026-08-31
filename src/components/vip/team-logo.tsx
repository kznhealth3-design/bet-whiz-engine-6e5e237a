import { useState } from "react";
import { cn } from "@/lib/utils";

/** Team crest from the provider; hides itself when no logo exists. */
export function TeamLogo({
  src,
  name,
  className,
}: {
  src: string | null | undefined;
  name: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) return null;
  return (
    <img
      src={src}
      alt={`${name} logo`}
      loading="lazy"
      onError={() => setFailed(true)}
      className={cn("size-5 shrink-0 object-contain", className)}
    />
  );
}
