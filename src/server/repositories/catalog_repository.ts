import type { Prisma } from "@/generated/prisma/client";
import { getDatabase } from "@/server/lib/database";
import { paginationMetadata, type Pagination } from "@/server/lib/pagination";
import { build_sort, type Sorting } from "@/server/lib/sorting";
import { photo_public_url } from "@/server/lib/variant-photo";
import type { CatalogProduct } from "@/server/schema/catalog_schema";

const catalogSort = {
  fields: {
    name: (direction: Prisma.SortOrder) => ({ name: direction }),
    brand: (direction: Prisma.SortOrder) => ({ brand: { name: direction } }),
    created_at: (direction: Prisma.SortOrder) => ({ created_at: direction }),
  },
  default: { field: "name" as const, direction: "asc" as const },
  tieBreaker: { field: "id" as const, order: { id: "asc" as const } },
};

function serialize(row: {
  id: string;
  name: string;
  description: string | null;
  photo_path: string | null;
  created_at: Date;
  brand: { id: string; name: string };
}): CatalogProduct {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    photo_url: photo_public_url(row.photo_path),
    brand: row.brand,
    created_at: row.created_at.toISOString(),
  };
}

export async function list_catalog_products(
  pagination: Pagination,
  search: string,
  sorting?: Sorting,
) {
  const where: Prisma.variantWhereInput = {
    is_active: true,
    brand: { is_active: true },
    ...(search
      ? {
          OR: [
            { name: { contains: search, mode: "insensitive" } },
            { description: { contains: search, mode: "insensitive" } },
            { brand: { name: { contains: search, mode: "insensitive" } } },
          ],
        }
      : {}),
  };
  const orderBy = build_sort<Prisma.variantOrderByWithRelationInput>(
    sorting,
    catalogSort,
  );
  return getDatabase().$transaction(
    async (tx) => {
      const rows = await tx.variant.findMany({
        where,
        select: {
          id: true,
          name: true,
          description: true,
          photo_path: true,
          created_at: true,
          brand: { select: { id: true, name: true } },
        },
        orderBy,
        skip: pagination.skip,
        take: pagination.take,
      });
      return {
        products: rows.map(serialize),
        ...paginationMetadata(await tx.variant.count({ where }), pagination),
      };
    },
    { isolationLevel: "RepeatableRead" },
  );
}
