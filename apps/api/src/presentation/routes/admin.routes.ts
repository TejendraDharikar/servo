import { Router, type RequestHandler } from "express";
import type { AdminController } from "../controllers/admin.controller.js";

interface AdminRoutesDependencies {
  controller: AdminController;
  /** requireAuth followed by requireRole(ADMIN) */
  adminOnly: RequestHandler[];
}

/** /api/admin: the moderation area. Admin accounts only. */
export function createAdminRoutes({ controller, adminOnly }: AdminRoutesDependencies): Router {
  const router = Router();
  router.use(...adminOnly);
  router.get("/summary", controller.getSummary);
  router.get("/reports", controller.listReportedRooms);
  router.get("/rooms/:id", controller.getRoom);
  router.post("/rooms/:id/suspend", controller.moderateRoom("suspend"));
  router.post("/rooms/:id/restore", controller.moderateRoom("restore"));
  router.post("/rooms/:id/dismiss-reports", controller.moderateRoom("dismiss-reports"));
  router.get("/hosts", controller.listHosts);
  router.get("/hosts/:id", controller.getHost);
  router.post("/hosts/:id/verify", controller.moderateHost("verify"));
  router.post("/hosts/:id/unverify", controller.moderateHost("unverify"));
  router.post("/hosts/:id/suspend", controller.moderateHost("suspend"));
  router.post("/hosts/:id/restore", controller.moderateHost("restore"));
  router.get("/providers", controller.listProviders);
  router.get("/providers/:id", controller.getProvider);
  router.post("/providers/:id/verify", controller.moderateProvider("verify"));
  router.post("/providers/:id/unverify", controller.moderateProvider("unverify"));
  router.get("/categories", controller.listCategories);
  router.post("/categories", controller.createCategory);
  router.put("/categories/order", controller.reorderCategories);
  router.patch("/categories/:id", controller.updateCategory);
  router.delete("/categories/:id", controller.deleteCategory);
  return router;
}
