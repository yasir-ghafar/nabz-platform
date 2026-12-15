import express from "express";

import { protect } from "../middleware/authMiddleware.js";
import {
    getMyDonor,
    upsertMyDonor,
    updateMyDonor,
    updateMyAvailability,
    deleteMyDonor,
    searchDonors,
    getDonor,
} from "../controllers/donorController.js";

const router = express.Router();

router.get("/me", protect, getMyDonor);
router.put("/me", protect, upsertMyDonor);
router.patch("/me/availability", protect, updateMyAvailability);
router.patch("/me", protect, updateMyDonor);
router.delete("/me", protect, deleteMyDonor);

router.get("/", searchDonors);
router.get("/:userId", getDonor);

export default router;
