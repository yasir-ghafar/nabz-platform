import jwt from "jsonwebtoken";
import { prisma } from "../config/db.js";

const readToken = (req) => {
    const header = req.headers.authorization;
    if (typeof header === "string" && header.startsWith("Bearer ")) {
        const token = header.slice("Bearer ".length).trim();
        if (token) return token;
    }

    const cookieHeader = req.headers.cookie;
    if (typeof cookieHeader !== "string") return null;

    for (const cookie of cookieHeader.split(";")) {
        const [name, ...rest] = cookie.trim().split("=");
        if (name === "jwt" && rest.length) {
            return decodeURIComponent(rest.join("="));
        }
    }

    return null;
};

const protect = async (req, res, next) => {
    const token = readToken(req);
    if (!token) {
        res.status(401).json({ error: "Not authorized" });
        return;
    }

    let decoded;
    try {
        decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch {
        res.status(401).json({ error: "Not authorized" });
        return;
    }

    if (!decoded || typeof decoded.id !== "string") {
        res.status(401).json({ error: "Not authorized" });
        return;
    }

    try {
        const user = await prisma.user.findUnique({
            where: { id: decoded.id },
            select: {
                id: true,
                name: true,
                email: true,
                phone: true,
            },
        });

        if (!user) {
            res.status(401).json({ error: "Not authorized" });
            return;
        }

        req.user = user;
        next();
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Something went wrong" });
    }
};

const adminEmails = () => {
    return (process.env.ADMIN_EMAILS || "")
        .split(",")
        .map((email) => email.trim().toLowerCase())
        .filter(Boolean);
};

const requireAdmin = (req, res, next) => {
    const email = req.user?.email?.toLowerCase();
    if (!email || !adminEmails().includes(email)) {
        res.status(403).json({ error: "Admin access required" });
        return;
    }

    next();
};

export { protect, requireAdmin };
