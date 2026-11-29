export const CATALOG_SORT_FIELDS = ["name", "brand", "created_at"] as const;

export interface CatalogProduct {
  id: string;
  name: string;
  description: string | null;
  photo_url: string | null;
  brand: { id: string; name: string };
  created_at: string;
}
