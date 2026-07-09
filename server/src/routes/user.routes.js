import { Router } from "express";

import { getProfile, updateMe } from "../controllers/user.controller.js";
import { requireAuth } from "../middleware/auth.middleware.js";

const router = Router();

router.use(requireAuth);

router.patch("/me", updateMe); // before /:username so it isn't captured
router.get("/:username", getProfile);

export default router;
