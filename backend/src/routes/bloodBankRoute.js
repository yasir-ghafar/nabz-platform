import express from "express";

import { protect, requireAdmin } from "../middleware/authMiddleware.js";
import {
    listBloodBanks,
    getBloodBank,
    createBloodBank,
    updateBloodBank,
    deleteBloodBank,
} from "../controllers/bloodBankController.js";

const router = express.Router();

router.get("/", listBloodBanks);
router.get("/:id", getBloodBank);

router.post("/", protect, requireAdmin, createBloodBank);
router.patch("/:id", protect, requireAdmin, updateBloodBank);
router.delete("/:id", protect, requireAdmin, deleteBloodBank);

export default router;