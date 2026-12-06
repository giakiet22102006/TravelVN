import { cache } from "react";
import { unstable_cache } from "next/cache";
import { RecordStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { CACHE_TAGS } from "@/lib/cache-tags";
import {
  CLIENT_DEPARTURE_SELECT,
  CLIENT_TOUR_SELECT,
  type RatingBreakdownMap,
  type TourReviewItem,
  serializeDeparture,
  serializeTourDates,
} from "@/lib/client-data/types";

const getClientTourBySlugCached = unstable_cache(
  async (slug: string) => {
    const tour = await prisma.tour.findFirst({
      where: {
        slug,
        deleted: false,
        status: RecordStatus.ACTIVE,
        category: { deleted: false, status: RecordStatus.ACTIVE },
      },
      include: {
        departures: {
          where: { status: RecordStatus.ACTIVE },
          orderBy: [{ departureDate: "asc" }],
          select: CLIENT_DEPARTURE_SELECT,
        },
        category: {
          select: {
            id: true,
            name: true,
            slug: true,
            parentId: true,
            parent: {
              select: {
                id: true,
                name: true,
                slug: true,
              },
            },
          },
        },
      },
    });

    if (!tour) return null;

    const [sameCategoryTours, rawReviews, groupedRatings] = await Promise.all([
      prisma.tour.findMany({
        where: {
          id: { not: tour.id },
          categoryId: tour.categoryId,
          deleted: false,
          status: RecordStatus.ACTIVE,
          category: { deleted: false, status: RecordStatus.ACTIVE },
        },
        select: CLIENT_TOUR_SELECT,
        orderBy: [{ position: "asc" }, { createdAt: "desc" }],
        take: 4,
      }),
      prisma.review.findMany({
        where: {
          tourId: tour.id,
          deleted: false,
          status: RecordStatus.ACTIVE,
        },
        orderBy: { createdAt: "desc" },
        take: 20,
        select: {
          id: true,
          tourId: true,
          userId: true,
          rating: true,
          comment: true,
          images: true,
          isVerifiedBooking: true,
          aiSentiment: true,
          adminReply: true,
          repliedAt: true,
          createdAt: true,
          user: {
            select: {
              id: true,
              fullName: true,
              avatar: true,
            },
          },
        },
      }),
      prisma.review.groupBy({
        by: ["rating"],
        where: {
          tourId: tour.id,
          deleted: false,
          status: RecordStatus.ACTIVE,
        },
        _count: { rating: true },
      }),
    ]);

    const ratingBreakdown: RatingBreakdownMap = {
      1: 0,
      2: 0,
      3: 0,
      4: 0,
      5: 0,
    };
    for (const row of groupedRatings) {
      if (row.rating >= 1 && row.rating <= 5) {
        ratingBreakdown[row.rating as 1 | 2 | 3 | 4 | 5] = row._count.rating;
      }
    }

    let relatedTours = sameCategoryTours;

    if (relatedTours.length < 4 && tour.category?.parentId) {
      const siblingCategoryTours = await prisma.tour.findMany({
        where: {
          id: { notIn: [tour.id, ...relatedTours.map((t) => t.id)] },
          deleted: false,
          status: RecordStatus.ACTIVE,
          category: {
            parentId: tour.category.parentId,
            deleted: false,
            status: RecordStatus.ACTIVE,
          },
        },
        select: CLIENT_TOUR_SELECT,
        orderBy: [{ position: "asc" }, { createdAt: "desc" }],
        take: 4 - relatedTours.length,
      });
      relatedTours = [...relatedTours, ...siblingCategoryTours];
    }

    const initialReviews: TourReviewItem[] = rawReviews.map((rev) => ({
      ...rev,
      images: Array.isArray(rev.images)
        ? rev.images.filter((img): img is string => typeof img === "string")
        : [],
      repliedAt: rev.repliedAt ? rev.repliedAt.toISOString() : null,
      createdAt: rev.createdAt.toISOString(),
    }));

    return {
      tour: {
        ...tour,
        departures: tour.departures.map(serializeDeparture),
        departureDate: tour.departureDate
          ? tour.departureDate.toISOString()
          : null,
        createdAt: tour.createdAt.toISOString(),
        updatedAt: tour.updatedAt.toISOString(),
        deletedAt: tour.deletedAt ? tour.deletedAt.toISOString() : null,
      },
      relatedTours: relatedTours.map(serializeTourDates),
      initialReviews,
      ratingBreakdown,
    };
  },
  ["client-tour-detail-v3"],
  {
    revalidate: 120,
    tags: [CACHE_TAGS.clientTours],
  }
);

export const getClientTourBySlug = cache(async (slug: string) =>
  getClientTourBySlugCached(slug)
);
