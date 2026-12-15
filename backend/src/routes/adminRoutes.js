import express from "express";

import { protect, requireAdmin } from "../middleware/authMiddleware.js";
import { updateDonorVerification } from "../controllers/donorController.js";
import {
    adminLogin,
    getSummary,
    listUsers,
    getUser,
    createUser,
    updateUser,
    deleteUser,
    listDonors,
    getAdminDonor,
    createAdminDonor,
    updateAdminDonor,
    deleteAdminDonor,
} from "../controllers/adminController.js";

const router = express.Router();

router.post("/login", adminLogin);

router.use(protect, requireAdmin);

router.get("/summary", getSummary);

router.get("/users", listUsers);
router.post("/users", createUser);
router.get("/users/:id", getUser);
router.patch("/users/:id", updateUser);
router.delete("/users/:id", deleteUser);

router.get("/donors", listDonors);
router.post("/donors", createAdminDonor);
router.patch("/donors/:userId/verification", updateDonorVerification);
router.get("/donors/:userId", getAdminDonor);
router.patch("/donors/:userId", updateAdminDonor);
router.delete("/donors/:userId", deleteAdminDonor);

export default router;
