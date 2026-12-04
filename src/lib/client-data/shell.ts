import { cache } from "react";
import { unstable_cache } from "next/cache";
import { RecordStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { CACHE_TAGS } from "@/lib/cache-tags";
import {
  type CategoryFlatItem,
  type CategoryTreeItem,
  DEFAULT_WEBSITE_INFO,
} from "@/lib/client-data/types";

const getClientShellDataCached = unstable_cache(
  async () => {
    const [rawCategories, websiteInfoRecord] = await Promise.all([
      prisma.category.findMany({
        where: {
          deleted: false,
          status: RecordStatus.ACTIVE,
        },
        orderBy: [{ position: "asc" }, { createdAt: "asc" }],
        select: {
          id: true,
          name: true,
          slug: true,
          parentId: true,
          avatar: true,
          position: true,
          description: true,
        },
      }),
      prisma.websiteInfo.findUnique({
        where: { id: "default" },
        select: {
          id: true,
          websiteName: true,
          phone: true,
          email: true,
          address: true,
          logo: true,
          favicon: true,
        },
      }),
    ]);

    const nodeMap = new Map<string, CategoryTreeItem>();
    for (const cat of rawCategories) {
      nodeMap.set(cat.id, { ...cat, children: [] });
    }

    const tree: CategoryTreeItem[] = [];
    for (const cat of rawCategories) {
      const node = nodeMap.get(cat.id)!;
      if (cat.parentId && nodeMap.has(cat.parentId)) {
        nodeMap.get(cat.parentId)!.children.push(node);
      } else {
        tree.push(node);
      }
    }

    const orderedFlat: CategoryFlatItem[] = [];
    const flatten = (nodes: CategoryTreeItem[], depth: number) => {
      for (const n of nodes) {
        const { children, ...rest } = n;
        orderedFlat.push({ ...rest, depth });
        if (children.length > 0) flatten(children, depth + 1);
      }
    };
    flatten(tree, 0);

    return {
      categories: orderedFlat,
      tree,
      websiteInfo: websiteInfoRecord ?? DEFAULT_WEBSITE_INFO,
    };
  },
  ["client-shell-data-v1"],
  {
    revalidate: 300,
    tags: [CACHE_TAGS.clientShell],
  }
);

/**
 * Shared cached loader for global client shell metadata (categories tree + websiteInfo).
 * React `cache()` deduplicates calls within one RSC pass; `unstable_cache` persists across requests
 * and is invalidated immediately by Admin category/settings mutations via `revalidateTag`.
 */
export const getClientShellData = cache(async () => getClientShellDataCached());

export async function resolveCategoryTreeBySlug(slug: string) {
  const normalized = slug.toLowerCase().trim();
  const { categories } = await getClientShellData();
  const target = categories.find((c) => c.slug.toLowerCase() === normalized);
  if (!target) {
    return { categoryInfo: null, categoryIds: null };
  }

  const childrenByParent = new Map<string, string[]>();
  for (const cat of categories) {
    if (!cat.parentId) continue;
    const list = childrenByParent.get(cat.parentId) ?? [];
    list.push(cat.id);
    childrenByParent.set(cat.parentId, list);
  }

  const collectedIds: string[] = [];
  const queue: string[] = [target.id];
  const visited = new Set<string>();

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (visited.has(current)) continue;
    visited.add(current);
    collectedIds.push(current);

    for (const childId of childrenByParent.get(current) ?? []) {
      if (!visited.has(childId)) {
        queue.push(childId);
      }
    }
  }

  return { categoryInfo: target, categoryIds: collectedIds };
}
