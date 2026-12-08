import express from "express";

import { register, login, logout, hello } from "../controllers/authController.js";

const router = express.Router();

router.get("/hello", hello);
router.post("/register", register);
router.post("/login", login);
router.post("/logout", logout);

export default router;