import type { RecordAccess } from "@/server/auth/record-access";
import { getDatabase } from "@/server/lib/database";
import type { Pagination } from "@/server/lib/pagination";
import type { Sorting } from "@/server/lib/sorting";
import {
  delete_variant_photo,
  save_variant_photo,
} from "@/server/lib/variant-photo";
import type {
  CreateVariantInput,
  UpdateVariantInput,
} from "@/server/schema/variants_schema";
import * as repository from "@/server/repositories/variants_repository";

export class VariantError extends Error {
  constructor(
    public code: "invalid_input" | "not_found" | "forbidden" | "conflict",
    message: string,
  ) {
    super(message);
  }
}

function can_create(access: RecordAccess, companyId: string) {
  return (
    access.superAdmin ||
    access.grants.some(
      (grant) =>
        grant.permission === "brandsAndVariants.add" &&
        ((grant.scope === "all" && !grant.companyId) ||
          (grant.companyId
            ? grant.companyId === companyId
            : access.companyIds.includes(companyId))),
    )
  );
}
function assigned_company(access: RecordAccess, requested: string | undefined) {
  if (access.superAdmin) return null;
  const unrestricted = access.grants.some(
    (grant) =>
      grant.permission === "brandsAndVariants.add" &&
      grant.scope === "all" &&
      !grant.companyId,
  );
  const granted = [
    ...new Set(
      access.grants
        .filter((grant) => grant.permission === "brandsAndVariants.add")
        .flatMap((grant) =>
          grant.companyId ? [grant.companyId] : access.companyIds,
        ),
    ),
  ];
  const choices = unrestricted ? access.companyIds : granted;
  if (choices.length === 1) {
    if (!can_create(access, choices[0])) {
      throw new VariantError(
        "forbidden",
        "You cannot create variants in this company.",
      );
    }
    return choices[0];
  }
  if (!requested) throw new VariantError("invalid_input", "Select a company.");
  if (!can_create(access, requested)) {
    throw new VariantError(
      "forbidden",
      "You cannot create variants in this company.",
    );
  }
  return requested;
}
async function company_options(access: RecordAccess) {
  const all =
    access.superAdmin ||
    access.grants.some(
      (grant) =>
        grant.permission === "brandsAndVariants.add" &&
        grant.scope === "all" &&
        !grant.companyId,
    );
  const ids = [
    ...new Set(
      access.grants
        .filter((grant) => grant.permission === "brandsAndVariants.add")
        .flatMap((grant) =>
          grant.companyId ? [grant.companyId] : access.companyIds,
        ),
    ),
  ];
  return getDatabase().company.findMany({
    where: all ? {} : { id: { in: ids } },
    select: { id: true, name: true },
    orderBy: [{ name: "asc" }, { id: "asc" }],
  });
}

function normalize_description(value: string | null | undefined) {
  if (value === undefined) return undefined;
  if (value === null) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length > 250) {
    throw new VariantError(
      "invalid_input",
      "Description must be 250 characters or fewer.",
    );
  }
  return trimmed;
}

export function variant_company(access: RecordAccess, requested?: string) {
  return assigned_company(access, requested);
}
export async function create_variant(
  input: CreateVariantInput,
  access: RecordAccess,
) {
  if (!input.brand_id?.trim()) {
    throw new VariantError("invalid_input", "Select a brand.");
  }
  if (!input.name?.trim()) {
    throw new VariantError("invalid_input", "Enter a variant name.");
  }
  const company_id = variant_company(access, input.company_id ?? undefined);
  const brand = await getDatabase().brand.findUnique({
    where: { id: input.brand_id },
    select: { company_id: true },
  });
  if (!brand) throw new VariantError("not_found", "Brand not found.");
  if (
    !access.superAdmin &&
    brand.company_id !== null &&
    brand.company_id !== company_id
  ) {
    throw new VariantError(
      "forbidden",
      "You cannot create variants for this brand.",
    );
  }
  const description = normalize_description(input.description ?? null) ?? null;
  const photoData = input.photo_data?.trim() || null;
  const created = await repository.create_variant(
    {
      brand_id: input.brand_id,
      company_id,
      name: input.name.trim(),
      description,
    },
    access.userId,
  );
  if (!photoData) return created;
  try {
    const photo = await save_variant_photo(created.id, photoData);
    const updated = await repository.update_variant(
      {
        id: created.id,
        photo_path: photo.path,
        photo_mime: photo.mime,
      },
      access,
    );
    return updated?.variant ?? created;
  } catch (error) {
    throw new VariantError(
      "invalid_input",
      error instanceof Error
        ? error.message
        : "Provide a JPEG, PNG, or WebP image.",
    );
  }
}
export function list_variants(
  pagination: Pagination,
  search: string,
  sorting: Sorting | undefined,
  access: RecordAccess,
  brandId?: string,
  companyId?: string,
) {
  return repository.list_variants(
    pagination,
    search,
    sorting,
    access,
    brandId,
    companyId,
  );
}
export async function get_variant(id: string, access: RecordAccess) {
  const result = await repository.get_variant(id, access);
  if (!result) throw new VariantError("not_found", "Variant not found.");
  return result;
}
export async function update_variant(
  input: UpdateVariantInput,
  access: RecordAccess,
) {
  if (!input.id) throw new VariantError("invalid_input", "Variant id is required.");
  if (input.name !== undefined && !input.name.trim()) {
    throw new VariantError("invalid_input", "Enter a variant name.");
  }
  const description = normalize_description(input.description);
  const photoData = input.photo_data?.trim() || null;
  const clearPhoto = Boolean(input.clear_photo) && !photoData;
  let photoPath: string | undefined;
  let photoMime: string | undefined;
  if (photoData) {
    try {
      const photo = await save_variant_photo(input.id, photoData);
      photoPath = photo.path;
      photoMime = photo.mime;
    } catch (error) {
      throw new VariantError(
        "invalid_input",
        error instanceof Error
          ? error.message
          : "Provide a JPEG, PNG, or WebP image.",
      );
    }
  }
  const updated = await repository.update_variant(
    {
      id: input.id,
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(description !== undefined ? { description } : {}),
      ...(input.is_active !== undefined ? { is_active: input.is_active } : {}),
      ...(clearPhoto
        ? { clear_photo: true }
        : photoPath
          ? { photo_path: photoPath, photo_mime: photoMime }
          : {}),
    },
    access,
  );
  if (!updated) throw new VariantError("not_found", "Variant not found.");
  if (
    updated.previous_photo_path &&
    (clearPhoto ||
      (photoPath !== undefined && photoPath !== updated.previous_photo_path))
  ) {
    await delete_variant_photo(updated.previous_photo_path);
  }
  return updated.variant;
}
export async function delete_variant(id: string, access: RecordAccess) {
  const result = await repository.delete_variant(id, access);
  if (result === "not_found") {
    throw new VariantError("not_found", "Variant not found.");
  }
  await delete_variant_photo(result.photo_path);
}
export async function get_variant_options(access: RecordAccess) {
  const companies = await company_options(access);
  const brands = await getDatabase().brand.findMany({
    where: access.superAdmin
      ? {}
      : {
          OR: [
            { company_id: { in: companies.map((company) => company.id) } },
            { company_id: null },
          ],
        },
    select: {
      id: true,
      name: true,
      company_id: true,
      company: { select: { id: true, name: true } },
    },
    orderBy: [{ name: "asc" }, { id: "asc" }],
  });
  return { brands, companies };
}
