export interface CatalogProduct {
  id: string;
  name: string;
  description: string | null;
  photo_url: string | null;
  brand: { id: string; name: string };
  created_at: string;
}

export interface CatalogPage {
  products: CatalogProduct[];
  total: number;
  page: number;
  page_size: number;
}
