import React from "react";
import type { Metadata } from "next";
import { getClientShellData } from "@/lib/client-data";
import { getCurrentUser } from "@/lib/client-auth";
import { ClientLayoutShell } from "@/components/client/ClientLayoutShell";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

function isValidFaviconUrl(url: string | null | undefined): url is string {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("//")) return false;
  return (
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("/")
  );
}

export async function generateMetadata(): Promise<Metadata> {
  try {
    const { websiteInfo } = await getClientShellData();
    if (!isValidFaviconUrl(websiteInfo?.favicon)) {
      return {};
    }
    const favicon = websiteInfo.favicon.trim();
    return {
      icons: {
        icon: favicon,
        shortcut: favicon,
      },
    };
  } catch (error) {
    logger.warn("Failed to load dynamic favicon metadata", undefined, error);
    return {};
  }
}

export default async function ClientLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [{ categories, tree, websiteInfo }, currentUser] = await Promise.all([
    getClientShellData(),
    getCurrentUser(),
  ]);

  return (
    <ClientLayoutShell
      initialCategories={categories}
      initialCategoryTree={tree}
      initialWebsiteInfo={websiteInfo}
      initialUser={currentUser}
    >
      {children}
    </ClientLayoutShell>
  );
}
