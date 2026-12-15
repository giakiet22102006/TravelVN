"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { ClientSplashScreen } from "./ClientSplashScreen";
import { useClientSplash } from "./useClientSplash";

interface ClientSplashHostProps {
  userId: string | null;
  fullName: string | null | undefined;
  brandName?: string;
}

/**
 * Dynamically loaded (`ssr: false`) splash host so localStorage/sessionStorage and
 * `<dialog>.showModal()` only run on the client, keeping SSR HTML and guest LCP untouched.
 */
export function ClientSplashHost({
  userId,
  fullName,
  brandName,
}: ClientSplashHostProps) {
  const pathname = usePathname() || "/";
  const { phase, leave } = useClientSplash({
    userId,
    pathname,
  });

  if (phase === "gone") {
    return null;
  }

  return (
    <ClientSplashScreen
      fullName={fullName}
      brandName={brandName}
      isLeaving={phase === "leaving"}
      onLeave={leave}
    />
  );
}
