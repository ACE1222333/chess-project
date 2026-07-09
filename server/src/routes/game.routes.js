import { Router } from "express";

import {
  validateMove,
  getMyGames,
  getGame,
} from "../controllers/game.controller.js";
import { requireAuth } from "../middleware/auth.middleware.js";

const router = Router();

// Stateless move validation. Public for now; Phase 3 moves authoritative
// game state behind the socket layer.
router.post("/validate-move", validateMove);

// Match history & replay (require login). Keep "/history" before "/:id" so it
// isn't captured by the id param.
router.get("/history", requireAuth, getMyGames);
router.get("/:id", requireAuth, getGame);

export default router;
