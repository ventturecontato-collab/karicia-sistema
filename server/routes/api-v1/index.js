import { Router } from "express";
import apiKeyAuth from "./middleware/auth.js";
import apiRateLimit from "./middleware/rateLimiter.js";
import auditLog from "./middleware/auditLog.js";
import { apiErrorHandler } from "./helpers/errors.js";
import { sbFetch, sbFetchWithCount } from "./helpers/supabase.js";
import leadsRouter from "./resources/leads.js";
import consultationsRouter from "./resources/consultations.js";
import financialRouter from "./resources/financial.js";
import webhooksRouter from "./resources/webhooks.js";

const router = Router();

// Apply middleware in order
router.use(apiKeyAuth(sbFetch));
router.use(apiRateLimit());
router.use(auditLog(sbFetch));

// Mount resource routers
router.use("/leads", leadsRouter(sbFetch, sbFetchWithCount));
router.use("/consultations", consultationsRouter(sbFetch, sbFetchWithCount));
router.use("/financial", financialRouter(sbFetch, sbFetchWithCount));
router.use("/webhooks", webhooksRouter(sbFetch));

// Error handler
router.use(apiErrorHandler);

export default router;
