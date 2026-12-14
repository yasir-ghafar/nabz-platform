import express from "express";

import { createProfile } from "../controllers/userProfileController.js"

const router = express.Router();

router.get("/me", createProfile)

export default router;