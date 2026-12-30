import { Router } from "express";
import { facilityControllers } from "../controllers/facilities.js";
import { allowRoles, requireAuth } from "../middleware/auth.js";

const router = Router();

for (const [path, controller] of Object.entries(facilityControllers)) {
  router.get(`/${path}`, controller.publicList);
  router.get(`/operations/${path}`, requireAuth, allowRoles("admin"), controller.list);
  router.post(`/operations/${path}`, requireAuth, allowRoles("admin"), controller.create);
  router.put(`/operations/${path}/:id`, requireAuth, allowRoles("admin"), controller.update);
  router.delete(`/operations/${path}/:id`, requireAuth, allowRoles("admin"), controller.archive);
}

export default router;
