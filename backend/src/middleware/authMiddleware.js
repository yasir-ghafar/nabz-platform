import jwt from "jsonwebtoken";
import { prisma } from "../config/db.js";

const cmsEmail = () => (process.env.CMS_EMAIL || "admin@admin.com").trim().toLowerCase();

const cmsPassword = () => process.env.CMS_PASSWORD || "admin";

const adminEmails = () => {
    return (process.env.ADMIN_EMAILS || "")
        .split(",")
        .map((email) => email.trim().toLowerCase())
        .filter(Boolean);
};

const authenticateCms = (email, password) => {
    const normalized = typeof email === "string" ? email.trim().toLowerCase() : "";
    if (!normalized || normalized !== cmsEmail()) return null;
    if (typeof password !== "string" || password !== cmsPassword()) return null;
    return { id: "cms", name: "Nabz Admin", email: normalized };
};

const isAdminEmail = (email) => {
    const normalized = typeof email === "string" ? email.trim().toLowerCase() : "";
    if (!normalized) return false;
    return normalized === cmsEmail() || adminEmails().includes(normalized);
};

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

    if (!decoded) {
        res.status(401).json({ error: "Not authorized" });
        return;
    }

    if (decoded.cms === true) {
        const email = typeof decoded.email === "string" ? decoded.email.trim().toLowerCase() : "";
        if (!email || email !== cmsEmail()) {
            res.status(401).json({ error: "Not authorized" });
            return;
        }

        req.user = { id: "cms", name: "Nabz Admin", email };
        next();
        return;
    }

    if (typeof decoded.id !== "string") {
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
                userType: true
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

const isAdmin = (user) => isAdminEmail(user?.userType === "admin");

const requireAdmin = (req, res, next) => {
    console.log(req.user)
    if (!isAdmin) {
        res.status(403).json({ error: "Admin access required" });
        return;
    }

    next();
};

export { protect, requireAdmin, authenticateCms, isAdmin };
