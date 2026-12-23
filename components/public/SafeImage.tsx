"use client";
import { useState, type ReactNode } from "react";

/** Brand media may be supplied by an administrator. Keep the local fallback when omitted or invalid. */
export default function SafeImage({
  src,
  fallback,
  className,
}: {
  src?: string;
  fallback: ReactNode;
  className?: string;
}) {
  const [failedUrl, setFailedUrl] = useState("");
  let safe = "";
  try {
    const url = new URL(src || "");
    if (url.protocol === "https:" && !url.username && !url.password)
      safe = url.href;
  } catch {
    /* no configured media */
  }
  if (!safe || failedUrl === safe) return <>{fallback}</>;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- tenant-selected HTTPS URL is deliberately not proxied by the application
    <img
      src={safe}
      alt=""
      className={className}
      referrerPolicy="no-referrer"
      loading="lazy"
      decoding="async"
      onError={() => setFailedUrl(safe)}
    />
  );
}
