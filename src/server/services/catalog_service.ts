import type { Pagination } from "@/server/lib/pagination";
import type { Sorting } from "@/server/lib/sorting";
import * as catalogRepository from "@/server/repositories/catalog_repository";

export function list_catalog_products(
  pagination: Pagination,
  search: string,
  sorting?: Sorting,
) {
  return catalogRepository.list_catalog_products(pagination, search, sorting);
}
