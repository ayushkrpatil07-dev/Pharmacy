import AuditLog from "../models/AuditLog.js";

export const recordAudit = async ({ actor, pharmacy = null, action, entity, entityId = "", details = {} }) => {
  await AuditLog.create({
    actor: actor || null,
    pharmacy: pharmacy || null,
    action,
    entity,
    entityId: String(entityId),
    details,
  });
};
