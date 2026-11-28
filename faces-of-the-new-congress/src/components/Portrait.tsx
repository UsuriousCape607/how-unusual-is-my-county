import { useState } from "react";
import { portraitSrc } from "../lib/deck";

interface Props {
  url: string;
  alt: string;
  /** CSS object-position for the crop, from the roster (e.g. "50% 20%"). */
  position?: string;
  size?: "large" | "thumb" | "tile";
  onUnavailable?: () => void;
}

/**
 * Consistent 3:4 crop with object-fit: cover; never stretched or overlaid. If the image fails, a neutral
 * placeholder says "Portrait unavailable" — no other person's picture is ever substituted.
 */
export default function Portrait({ url, alt, position, size = "large", onUnavailable }: Props) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  if (failedUrl === url) {
    return (
      <div className={`portrait portrait-missing ${size}`} role="img" aria-label="Portrait unavailable">
        <svg viewBox="0 0 48 64" aria-hidden="true" focusable="false"><circle cx="24" cy="24" r="10" /><path d="M6 60c2-12 9-18 18-18s16 6 18 18z" /></svg>
        {size === "large" && <span>Portrait unavailable</span>}
      </div>
    );
  }
  return (
    <div className={`portrait ${size}`}>
      <img src={portraitSrc(url)} alt={alt} decoding="async" draggable={false} loading={size !== "large" ? "lazy" : undefined}
        style={position ? { objectPosition: position } : undefined}
        onError={() => { setFailedUrl(url); onUnavailable?.(); }} />
    </div>
  );
}
