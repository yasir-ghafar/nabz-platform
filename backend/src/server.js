import express from "express";
import { rateLimit } from "express-rate-limit";
import { config } from "dotenv" 

import { connectDB, disconnectDB } from "./config/db.js";


// import Routes
import authRoutes from "./routes/authRoutes.js";
import profileRoutes from "./routes/userProfileRoutes.js";
import donorRoutes from "./routes/donorRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import bloodBankRoutes from "./routes/bloodBankRoute.js";


config();

const app = express();

const FIFTEEN_MINUTES = 15 * 60 * 1000;

const apiLimiter = rateLimit({
    windowMs: FIFTEEN_MINUTES,
    limit: 100,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Too many requests. Please try again later." },
});

const authLimiter = rateLimit({
    windowMs: FIFTEEN_MINUTES,
    limit: 10,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Too many attempts. Please try again later." },
});

// Body Parsing middlewares
app.use(express.json());
app.use(express.urlencoded({extended: true}));

app.use(apiLimiter);


app.use("/auth/register", authLimiter);
app.use("/auth/login", authLimiter);
app.use("/admin/login", authLimiter);

app.use("/auth", authRoutes);
app.use("/profile", profileRoutes);
app.use("/donors", donorRoutes);
app.use("/admin", adminRoutes);
app.use("/blood-banks", bloodBankRoutes);

const PORT = 5001;
const server = app.listen(PORT, () => {
    console.log(`Server running on PORT ${PORT}`);
});


// Handle unhandled promise rejections (e.g., database connection errors)
process.on("unhandledRejection", (err) => {
    console.error("Unhandled Rejection:", err);
    server.close(async () => {
        await disconnectDB();
        process.exit(1);
    });
});

// Handle uncaught exceptions
process.on("uncaughtException", (err) => {
    console.error("Uncaught Exception:", err);
    server.close(async () => {
        await disconnectDB();
        process.exit(1);
    });
});

//Graceful shutdown 
process.on("SIGTERM", () => {
    console.error("SIGTERM received, shutting down gracefully");
    server.close(async () => {
        await disconnectDB();
        process.exit(0);
    });
});
