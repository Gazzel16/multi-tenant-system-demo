"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { TableView, type TableColumn } from "@/components/common/table/table-view";
import { Pagination } from "@/components/common/pagination";
import { Button } from "@/components/ui/button";
import type { InventoryBrand } from "@/types/inventory";
import type { TableSort } from "@/types/table-views";
import { DEFAULT_PAGE_SIZE, PAGE_SIZE_OPTIONS, paginateItems } from "@/utils/pagination";
import { sortTableRows } from "@/utils/table-views";
import { StockHoldersDialog, type StockHolder } from "../dialog/stock-holders-dialog";
import { formatQuantity } from "../quantity";

type Balance = InventoryBrand["variants"][number];
type GroupedVariant = {
  product_id: string;
  product: Balance["product"];
  qty: string;
  locations: StockHolder[];
};

function sum_quantities(values: string[]) {
  const total = values.reduce((sum, value) => sum + Number(value), 0);
  return Number.isInteger(total) ? String(total) : String(total);
}

function group_variants(rows: Balance[]): GroupedVariant[] {
  const groups = new Map<string, GroupedVariant>();
  for (const row of rows) {
    const existing = groups.get(row.product.id);
    if (existing) {
      existing.locations.push({
        id: row.id,
        qty: row.qty,
        facility: row.facility,
        company: row.company,
      });
      existing.qty = sum_quantities([existing.qty, row.qty]);
      continue;
    }
    groups.set(row.product.id, {
      product_id: row.product.id,
      product: row.product,
      qty: row.qty,
      locations: [{
        id: row.id,
        qty: row.qty,
        facility: row.facility,
        company: row.company,
      }],
    });
  }
  for (const group of groups.values()) {
    group.locations.sort((left, right) =>
      left.facility.name.localeCompare(right.facility.name) || left.id.localeCompare(right.id),
    );
  }
  return [...groups.values()];
}

export function InventoryVariantsTable({ brand }: { brand: InventoryBrand }) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(DEFAULT_PAGE_SIZE);
  const [sorting, setSorting] = useState<TableSort | null>(null);
  const [selected, setSelected] = useState<GroupedVariant | null>(null);
  const grouped = useMemo(() => group_variants(brand.variants), [brand.variants]);

  const columns: TableColumn<GroupedVariant>[] = [
    {
      id: "variant",
      header: "Variant",
      sortable: true,
      freezable: true,
      value: (row) => row.product.variant.name,
      cell: (row) => (
        <div className="flex items-center gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted/40">
            {row.product.variant.photo_url ? (
              // eslint-disable-next-line @next/next/no-img-element -- local /uploads URL
              <img src={row.product.variant.photo_url} alt="" className="size-full object-cover" />
            ) : (
              <span className="text-[10px] text-muted-foreground">—</span>
            )}
          </div>
          <p className="font-medium">{row.product.variant.name}</p>
        </div>
      ),
    },
    { id: "type", header: "Product Type", sortable: true, freezable: true, value: (row) => row.product.product_type.name },
    { id: "unit", header: "Unit of Measure", sortable: true, freezable: true, value: (row) => `${row.product.base_unit.name} (${row.product.base_unit.symbol})` },
    {
      id: "qty",
      header: "Available Stock",
      sortable: true,
      freezable: true,
      align: "right",
      className: "text-right tabular-nums",
      value: (row) => Number(row.qty),
      compare: (left, right) =>
        left.product.base_unit.id.localeCompare(right.product.base_unit.id) || Number(left.qty) - Number(right.qty),
      cell: (row) => formatQuantity(row.qty),
    },
    {
      id: "locations",
      header: "Locations",
      cell: (row) => (
        <ul className="space-y-1 text-sm">
          {row.locations.map((location) => (
            <li key={location.id}>{location.facility.name}</li>
          ))}
        </ul>
      ),
    },
    {
      id: "movement",
      header: "Stock movement",
      cell: (row) =>
        row.locations.length === 1 ? (
          <Button asChild variant="outline" size="sm">
            <Link
              href={`/inventory/${row.locations[0].id}/history`}
              aria-label={`Stock movement for ${row.product.variant.name}`}
            >
              Stock movement
            </Link>
          </Button>
        ) : (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setSelected(row)}
            aria-label={`Stock movement for ${row.product.variant.name}`}
          >
            Stock movement
          </Button>
        ),
    },
  ];

  const sorted = useMemo(() => {
    const active = sorting ?? { field: "variant", direction: "asc" as const };
    const column = columns.find((column) => column.id === active.field);
    return sortTableRows(grouped, active, column?.value ?? (() => null), (row) => row.product_id, column?.compare);
  }, [grouped, sorting]);
  const paginated = paginateItems(sorted, page, pageSize);

  return (
    <div className="min-w-0">
      <h2 className="mb-3 text-sm font-medium">{brand.name} variants</h2>
      <TableView
        data={paginated.items}
        columns={columns}
        rowKey={(row) => row.product_id}
        caption={`${brand.name} variants`}
        sortingMode="server"
        sorting={sorting}
        onSortingChange={(value) => {
          setSorting(value);
          setPage(1);
        }}
        defaultSorting={{ field: "variant", direction: "asc" }}
      />
      {grouped.length > 0 && (
        <Pagination
          metadata={paginated}
          limitOptions={PAGE_SIZE_OPTIONS}
          onPrev={() => setPage(paginated.page - 1)}
          onNext={() => setPage(paginated.page + 1)}
          onPage={setPage}
          onLimitChange={(value) => {
            setPageSize(value);
            setPage(1);
          }}
        />
      )}
      {selected && (
        <StockHoldersDialog
          variantName={selected.product.variant.name}
          unit={`${selected.product.base_unit.name} (${selected.product.base_unit.symbol})`}
          holders={selected.locations}
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  );
}
