import express from "express";
import { config } from "dotenv" 

import { connectDB, disconnectDB } from "./config/db.js";


// import Routes
import authRoutes from "./routes/authRoutes.js";
import profileRoutes from "./routes/userProfileRoutes.js";
import donorRoutes from "./routes/donorRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";


config();

const app = express();

// Body Parsing middlewares
app.use(express.json());
app.use(express.urlencoded({extended: true}));

app.get("/hello", (req, res) => {
    res.json({
        message: "Nabz Server Says Hi"
    })
});

app.use("/auth", authRoutes);
app.use("/profile", profileRoutes);
app.use("/donors", donorRoutes);
app.use("/admin", adminRoutes);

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
