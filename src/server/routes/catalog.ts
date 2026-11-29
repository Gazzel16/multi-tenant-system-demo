import { Router } from "express";
import { requireAuthUser } from "@/server/auth/session";
import { loadRecordAccess, requirePermission } from "@/server/auth/record-access";
import { list_catalog } from "@/server/controllers/catalog_controller";

export const catalogRouter = Router();

catalogRouter.use(requireAuthUser, loadRecordAccess);
catalogRouter.get("/", requirePermission("products", "view"), list_catalog);
