import type { Request, Response } from "express";
import { parsePagination, PaginationError } from "@/server/lib/pagination";
import { parse_sort, SortingError } from "@/server/lib/sorting";
import { CATALOG_SORT_FIELDS } from "@/server/schema/catalog_schema";
import * as service from "@/server/services/catalog_service";

export async function list_catalog(req: Request, res: Response) {
  try {
    const search = typeof req.query.search === "string" ? req.query.search : "";
    res.json(
      await service.list_catalog_products(
        parsePagination(req.query),
        search,
        parse_sort(req.query, CATALOG_SORT_FIELDS),
      ),
    );
  } catch (error) {
    if (error instanceof PaginationError || error instanceof SortingError) {
      res.status(400).json({ error: error.message });
      return;
    }
    console.error("Catalog request failed:", error);
    res.status(500).json({ error: "The catalog request could not be completed." });
  }
}
