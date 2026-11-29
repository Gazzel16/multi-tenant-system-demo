"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Package } from "lucide-react";
import { Pagination } from "@/components/common/pagination";
import { AsyncStatus } from "@/components/common/async-status";
import { Button } from "@/components/ui/button";
import type { CatalogPage } from "@/types/catalog";
import { DEFAULT_PAGE_SIZE, paginationFromApi } from "@/utils/pagination";

const SEARCH_DEBOUNCE_MS = 300;

export default function ProductsList() {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [retry, setRetry] = useState(0);
  const [data, setData] = useState<CatalogPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      const next = search.trim();
      setQuery((prev) => {
        if (prev === next) return prev;
        setPage(1);
        return next;
      });
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timeout);
  }, [search]);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({
          page: String(page),
          page_size: String(pageSize),
          ...(query ? { search: query } : {}),
        });
        const response = await fetch(`/api/catalog?${params}`, {
          credentials: "include",
          signal: controller.signal,
        });
        if (response.status === 401) {
          router.replace("/login");
          return;
        }
        if (response.status === 403) {
          router.replace("/dashboard");
          return;
        }
        const body = await response.json();
        if (!response.ok) throw new Error(body.error ?? "Could not load products.");
        if (!controller.signal.aborted) setData(body);
      } catch (failure) {
        if (!controller.signal.aborted) {
          setError(failure instanceof Error ? failure.message : "Could not load products.");
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [page, pageSize, query, retry, router]);

  const pagination = paginationFromApi(data ?? { page, page_size: pageSize, total: 0 });

  return (
    <div className="space-y-6">
      <header>
        <h1 className="flex items-center gap-2 text-2xl font-semibold">
          <Package className="size-7 text-primary" aria-hidden="true" />
          Catalogs
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Explore products by name or brand.
        </p>
      </header>

      <div>
        <label className="sr-only" htmlFor="product-search">
          Search catalogs
        </label>
        <input
          id="product-search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search by product or brand"
          maxLength={160}
          className="h-10 w-full rounded-md border bg-white px-3 text-sm sm:max-w-md"
        />
      </div>

      {error ? (
        <div className="space-y-3">
          <AsyncStatus loading={false} error={error} />
          <Button variant="outline" onClick={() => setRetry((value) => value + 1)}>
            Try again
          </Button>
        </div>
      ) : loading && !data ? (
        <p role="status" className="text-sm text-muted-foreground">
          Loading catalogs…
        </p>
      ) : !data?.products.length ? (
        <p className="text-sm text-muted-foreground">
          No active products match your search.
        </p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {data.products.map((product) => (
            <li key={product.id} className="rounded-xl border bg-card p-4">
              <div className="flex items-start gap-4">
                <div className="flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted/40">
                  {product.photo_url ? (
                    // eslint-disable-next-line @next/next/no-img-element -- local /uploads URL
                    <img
                      src={product.photo_url}
                      alt=""
                      className="size-full object-cover"
                    />
                  ) : (
                    <Package
                      className="size-8 text-muted-foreground"
                      aria-hidden="true"
                    />
                  )}
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <h2 className="break-words font-semibold leading-snug">
                    {product.name}
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    {product.brand.name}
                  </p>
                  {product.description ? (
                    <p className="text-sm text-muted-foreground">
                      {product.description}
                    </p>
                  ) : null}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Pagination
        metadata={pagination}
        onPrev={() => setPage((value) => Math.max(1, value - 1))}
        onNext={() => setPage((value) => value + 1)}
        onPage={setPage}
        onLimitChange={(value) => {
          setPageSize(value);
          setPage(1);
        }}
        disabled={loading}
      />
    </div>
  );
}
