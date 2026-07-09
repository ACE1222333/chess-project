import { Router } from "express";

import {
  listFriends,
  sendRequest,
  acceptRequest,
  removeFriend,
  relationshipStatus,
} from "../controllers/friend.controller.js";
import { requireAuth } from "../middleware/auth.middleware.js";

const router = Router();

router.use(requireAuth); // all friend routes require login

router.get("/", listFriends);
router.post("/request", sendRequest);
router.post("/accept", acceptRequest);
router.post("/remove", removeFriend);
router.get("/status/:userId", relationshipStatus);

export default router;
