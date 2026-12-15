import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { prisma } from "../config/db.js";
import { authenticateCms } from "../middleware/authMiddleware.js";
import {
    presentDonor,
    parseDonorUpsert,
    parseDonorPatch,
    parseAvailability,
    parseVerification,
    normalizeBloodType,
} from "../utils/donorHelper.js";

const MAX_LIMIT = 50;
const DEFAULT_LIMIT = 20;
const VERIFICATION_STATUSES = ["PENDING", "ID_CHECKED", "REJECTED"];
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^[0-9+\-()\s]{7,20}$/;

const userSelect = {
    id: true,
    name: true,
    email: true,
    phone: true,
    createdAt: true,
    donorProfile: {
        select: {
            bloodType: true,
            city: true,
            area: true,
            verificationStatus: true,
            isAvailable: true,
            donationCount: true,
        },
    },
};

const donorListSelect = {
    userId: true,
    bloodType: true,
    area: true,
    city: true,
    latitude: true,
    longitude: true,
    phonePublic: true,
    verificationStatus: true,
    lastDonatedAt: true,
    isAvailable: true,
    donationCount: true,
    updatedAt: true,
    user: { select: { name: true, email: true, phone: true } },
};

const donorDetailSelect = {
    ...donorListSelect,
    medicalNotes: true,
};

const uniqueMessage = (error) => {
    const target = Array.isArray(error?.meta?.target)
        ? error.meta.target.join(" ")
        : String(error?.meta?.target ?? "");

    if (target.includes("email")) return "A user already exists with this email";
    if (target.includes("phone")) return "A user already exists with this phone number";
    if (target.includes("userId") || target.includes("donor")) {
        return "This user already has a donor profile";
    }
    return "A user already exists with that email or phone";
};

const asyncHandler = (fn) => async (req, res) => {
    try {
        await fn(req, res);
    } catch (error) {
        console.error(error);
        if (res.headersSent) return;
        if (error?.code === "P2002") {
            res.status(400).json({ error: uniqueMessage(error) });
            return;
        }
        res.status(500).json({ error: "Something went wrong" });
    }
};

const readPositiveInt = (value, fallback, max) => {
    if (value === undefined) return { value: fallback };
    if (typeof value !== "string" || !/^[0-9]+$/.test(value)) return { error: true };

    const number = Number(value);
    if (!Number.isInteger(number) || number < 1 || (max && number > max)) return { error: true };
    return { value: number };
};

const presentUser = (user) => ({
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    createdAt: user.createdAt,
    donor: user.donorProfile
        ? {
            bloodType: user.donorProfile.bloodType,
            city: user.donorProfile.city,
            area: user.donorProfile.area,
            verificationStatus: user.donorProfile.verificationStatus,
            isAvailable: user.donorProfile.isAvailable,
            donationCount: user.donorProfile.donationCount,
        }
        : null,
});

const presentAdminDonor = (profile, includeMedicalNotes) => ({
    ...presentDonor(profile, { includeMedicalNotes }),
    email: profile.user?.email ?? null,
    accountPhone: profile.user?.phone ?? null,
});

const parseName = (value) => {
    if (typeof value !== "string" || !value.trim()) return { error: "name is required" };
    const name = value.trim();
    if (name.length > 80) return { error: "name must be 80 characters or fewer" };
    return { value: name };
};

const parseEmail = (value) => {
    if (typeof value !== "string" || !value.trim()) return { error: "email is required" };
    const email = value.trim().toLowerCase();
    if (!EMAIL_PATTERN.test(email) || email.length > 120) {
        return { error: "email must be a valid email address" };
    }
    return { value: email };
};

const parsePhone = (value) => {
    if (typeof value !== "string" || !value.trim()) return { error: "phone is required" };
    const phone = value.trim();
    if (!PHONE_PATTERN.test(phone)) {
        return { error: "phone must be 7 to 20 characters and contain only digits, spaces, +, -, or parentheses" };
    }
    return { value: phone };
};

const parsePassword = (value, required) => {
    if (value === undefined || value === null || value === "") {
        if (required) return { error: "password is required" };
        return { absent: true };
    }
    if (typeof value !== "string" || value.length < 6) {
        return { error: "password must be at least 6 characters" };
    }
    if (value.length > 72) return { error: "password must be 72 characters or fewer" };
    return { value };
};

const parseUserBody = (body, { creating }) => {
    const source = body ?? {};
    const data = {};
    const errors = [];
    const has = (key) => Object.prototype.hasOwnProperty.call(source, key);

    if (creating || has("name")) {
        const name = parseName(source.name);
        if (name.error) errors.push(name.error);
        else data.name = name.value;
    }

    if (creating || has("email")) {
        const email = parseEmail(source.email);
        if (email.error) errors.push(email.error);
        else data.email = email.value;
    }

    if (creating || has("phone")) {
        const phone = parsePhone(source.phone);
        if (phone.error) errors.push(phone.error);
        else data.phone = phone.value;
    }

    const password = parsePassword(source.password, creating);
    if (password.error) errors.push(password.error);

    if (errors.length) return { ok: false, error: errors.join(". ") };
    if (!creating && !Object.keys(data).length && password.absent) {
        return { ok: false, error: "Provide at least one of name, email, phone, or password" };
    }

    return { ok: true, data, password: password.absent ? null : password.value };
};

const parseAdminDonorUpdate = (body) => {
    const source = body ?? {};
    const data = {};
    const errors = [];
    const has = (key) => Object.prototype.hasOwnProperty.call(source, key);

    if (has("bloodType")) {
        const bloodType = normalizeBloodType(source.bloodType);
        if (!bloodType) errors.push("bloodType must be one of A+, A-, B+, B-, AB+, AB-, O+, O-");
        else data.bloodType = bloodType;
    }

    const profileKeys = ["area", "city", "phone", "phonePublic", "notes", "medicalNotes", "latitude", "longitude", "lat", "lng"];
    const profileBody = {};
    let hasProfileField = false;
    for (const key of profileKeys) {
        if (has(key)) {
            profileBody[key] = source[key];
            hasProfileField = true;
        }
    }

    if (hasProfileField) {
        const parsed = parseDonorPatch(profileBody);
        if (!parsed.ok) errors.push(parsed.error);
        else Object.assign(data, parsed.data);
    }

    if (has("isAvailable")) {
        const parsed = parseAvailability(source);
        if (!parsed.ok) errors.push(parsed.error);
        else data.isAvailable = parsed.isAvailable;
    }

    if (has("verificationStatus") || has("status")) {
        const parsed = parseVerification(source);
        if (!parsed.ok) errors.push(parsed.error);
        else data.verificationStatus = parsed.verificationStatus;
    }

    if (has("donationCount")) {
        const count = typeof source.donationCount === "number"
            ? source.donationCount
            : Number(source.donationCount);
        if (source.donationCount === "" || source.donationCount === null || !Number.isInteger(count) || count < 0 || count > 10000) {
            errors.push("donationCount must be a whole number from 0 to 10000");
        } else {
            data.donationCount = count;
        }
    }

    if (has("lastDonatedAt")) {
        if (source.lastDonatedAt === null || source.lastDonatedAt === "") {
            data.lastDonatedAt = null;
        } else if (typeof source.lastDonatedAt !== "string") {
            errors.push("lastDonatedAt must be a date");
        } else {
            const date = new Date(source.lastDonatedAt);
            if (Number.isNaN(date.getTime())) errors.push("lastDonatedAt must be a date");
            else data.lastDonatedAt = date;
        }
    }

    if (errors.length) return { ok: false, error: errors.join(". ") };
    if (!Object.keys(data).length) return { ok: false, error: "Provide at least one field to update" };
    return { ok: true, data };
};

const readSearch = (value) => {
    if (value === undefined || value === "") return { value: "" };
    if (typeof value !== "string") return { error: true };
    return { value: value.trim().slice(0, 80) };
};

const adminLogin = (req, res) => {
    const account = authenticateCms(req.body?.email, req.body?.password);
    if (!account) {
        res.status(401).json({ error: "Invalid email or password" });
        return;
    }

    try {
        const token = jwt.sign(
            { id: account.id, email: account.email, cms: true },
            process.env.JWT_SECRET,
            { expiresIn: process.env.JWT_EXPIRES_IN || "7d" }
        );

        res.status(200).json({
            status: "success",
            data: { user: account },
            token,
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Something went wrong" });
    }
};

const getSummary = asyncHandler(async (req, res) => {
    const [users, donors, ready, pending, recentUsers, pendingProfiles] = await Promise.all([
        prisma.user.count(),
        prisma.userProfile.count(),
        prisma.userProfile.count({ where: { isAvailable: true } }),
        prisma.userProfile.count({ where: { verificationStatus: "PENDING" } }),
        prisma.user.findMany({
            take: 5,
            orderBy: { createdAt: "desc" },
            select: userSelect,
        }),
        prisma.userProfile.findMany({
            where: { verificationStatus: "PENDING" },
            take: 5,
            orderBy: [{ updatedAt: "desc" }, { userId: "asc" }],
            select: donorListSelect,
        }),
    ]);

    res.status(200).json({
        status: "success",
        data: {
            counts: { users, donors, ready, pending },
            recentUsers: recentUsers.map(presentUser),
            pendingDonors: pendingProfiles.map((profile) => presentAdminDonor(profile, false)),
        },
    });
});

const listUsers = asyncHandler(async (req, res) => {
    const page = readPositiveInt(req.query.page, 1);
    const limit = readPositiveInt(req.query.limit, DEFAULT_LIMIT, MAX_LIMIT);
    const search = readSearch(req.query.q);
    const errors = [];

    if (page.error) errors.push("page must be an integer of 1 or greater");
    if (limit.error) errors.push(`limit must be an integer between 1 and ${MAX_LIMIT}`);
    if (search.error) errors.push("q must be a string");
    if (errors.length) {
        res.status(400).json({ error: errors.join(". ") });
        return;
    }

    const where = search.value
        ? {
            OR: [
                { name: { contains: search.value, mode: "insensitive" } },
                { email: { contains: search.value, mode: "insensitive" } },
                { phone: { contains: search.value, mode: "insensitive" } },
            ],
        }
        : {};

    const [total, users] = await Promise.all([
        prisma.user.count({ where }),
        prisma.user.findMany({
            where,
            select: userSelect,
            orderBy: [{ createdAt: "desc" }, { id: "asc" }],
            skip: (page.value - 1) * limit.value,
            take: limit.value,
        }),
    ]);

    res.status(200).json({
        status: "success",
        data: {
            users: users.map(presentUser),
            page: page.value,
            limit: limit.value,
            total,
        },
    });
});

const getUser = asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({
        where: { id: req.params.id },
        select: userSelect,
    });

    if (!user) {
        res.status(404).json({ error: "User not found" });
        return;
    }

    res.status(200).json({ status: "success", data: presentUser(user) });
});

const createUser = asyncHandler(async (req, res) => {
    const parsed = parseUserBody(req.body, { creating: true });
    if (!parsed.ok) {
        res.status(400).json({ error: parsed.error });
        return;
    }

    const password = await bcrypt.hash(parsed.password, 10);
    const user = await prisma.user.create({
        data: { ...parsed.data, password },
        select: userSelect,
    });

    res.status(201).json({ status: "success", data: presentUser(user) });
});

const updateUser = asyncHandler(async (req, res) => {
    const existing = await prisma.user.findUnique({
        where: { id: req.params.id },
        select: { id: true },
    });

    if (!existing) {
        res.status(404).json({ error: "User not found" });
        return;
    }

    const parsed = parseUserBody(req.body, { creating: false });
    if (!parsed.ok) {
        res.status(400).json({ error: parsed.error });
        return;
    }

    const data = { ...parsed.data };
    if (parsed.password) data.password = await bcrypt.hash(parsed.password, 10);

    const user = await prisma.user.update({
        where: { id: existing.id },
        data,
        select: userSelect,
    });

    res.status(200).json({ status: "success", data: presentUser(user) });
});

const deleteUser = asyncHandler(async (req, res) => {
    if (req.params.id === req.user.id) {
        res.status(400).json({ error: "You can't delete the account you're signed in with" });
        return;
    }

    const existing = await prisma.user.findUnique({
        where: { id: req.params.id },
        select: { id: true },
    });

    if (!existing) {
        res.status(404).json({ error: "User not found" });
        return;
    }

    await prisma.user.delete({ where: { id: existing.id } });
    res.status(200).json({ status: "success", message: "User deleted" });
});

const listDonors = asyncHandler(async (req, res) => {
    const page = readPositiveInt(req.query.page, 1);
    const limit = readPositiveInt(req.query.limit, DEFAULT_LIMIT, MAX_LIMIT);
    const search = readSearch(req.query.q);
    const errors = [];
    const where = {};

    if (page.error) errors.push("page must be an integer of 1 or greater");
    if (limit.error) errors.push(`limit must be an integer between 1 and ${MAX_LIMIT}`);
    if (search.error) errors.push("q must be a string");

    if (req.query.bloodType !== undefined && req.query.bloodType !== "") {
        if (typeof req.query.bloodType !== "string") {
            errors.push("bloodType must be one of A+, A-, B+, B-, AB+, AB-, O+, O-");
        } else {
            const bloodType = normalizeBloodType(req.query.bloodType);
            if (!bloodType) errors.push("bloodType must be one of A+, A-, B+, B-, AB+, AB-, O+, O-");
            else where.bloodType = bloodType;
        }
    }

    if (req.query.verificationStatus !== undefined && req.query.verificationStatus !== "") {
        const status = req.query.verificationStatus;
        if (typeof status !== "string" || !VERIFICATION_STATUSES.includes(status)) {
            errors.push("verificationStatus must be PENDING, ID_CHECKED, or REJECTED");
        } else {
            where.verificationStatus = status;
        }
    }

    if (req.query.availability !== undefined && req.query.availability !== "" && req.query.availability !== "all") {
        if (req.query.availability === "ready") where.isAvailable = true;
        else if (req.query.availability === "resting") where.isAvailable = false;
        else errors.push("availability must be ready or resting");
    }

    if (errors.length) {
        res.status(400).json({ error: errors.join(". ") });
        return;
    }

    if (search.value) {
        where.OR = [
            { city: { contains: search.value, mode: "insensitive" } },
            { area: { contains: search.value, mode: "insensitive" } },
            { phonePublic: { contains: search.value, mode: "insensitive" } },
            { user: { name: { contains: search.value, mode: "insensitive" } } },
            { user: { email: { contains: search.value, mode: "insensitive" } } },
            { user: { phone: { contains: search.value, mode: "insensitive" } } },
        ];
    }

    const [total, profiles] = await Promise.all([
        prisma.userProfile.count({ where }),
        prisma.userProfile.findMany({
            where,
            select: donorListSelect,
            orderBy: [{ updatedAt: "desc" }, { userId: "asc" }],
            skip: (page.value - 1) * limit.value,
            take: limit.value,
        }),
    ]);

    res.status(200).json({
        status: "success",
        data: {
            donors: profiles.map((profile) => presentAdminDonor(profile, false)),
            page: page.value,
            limit: limit.value,
            total,
        },
    });
});

const getAdminDonor = asyncHandler(async (req, res) => {
    const profile = await prisma.userProfile.findUnique({
        where: { userId: req.params.userId },
        select: donorDetailSelect,
    });

    if (!profile) {
        res.status(404).json({ error: "Donor profile not found" });
        return;
    }

    res.status(200).json({ status: "success", data: presentAdminDonor(profile, true) });
});

const createAdminDonor = asyncHandler(async (req, res) => {
    const userId = typeof req.body?.userId === "string" ? req.body.userId.trim() : "";
    if (!userId) {
        res.status(400).json({ error: "userId is required" });
        return;
    }

    const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { id: true },
    });

    if (!user) {
        res.status(404).json({ error: "User not found" });
        return;
    }

    const existing = await prisma.userProfile.findUnique({
        where: { userId },
        select: { userId: true },
    });

    if (existing) {
        res.status(409).json({ error: "This user already has a donor profile" });
        return;
    }

    const parsed = parseDonorUpsert(req.body);
    if (!parsed.ok) {
        res.status(400).json({ error: parsed.error });
        return;
    }

    const created = await prisma.userProfile.create({
        data: {
            userId,
            ...parsed.data,
            verificationStatus: "PENDING",
            isAvailable: true,
            donationCount: 0,
            updatedAt: new Date().toISOString(),
        },
        select: donorDetailSelect,
    });

    res.status(201).json({ status: "success", data: presentAdminDonor(created, true) });
});

const updateAdminDonor = asyncHandler(async (req, res) => {
    const existing = await prisma.userProfile.findUnique({
        where: { userId: req.params.userId },
        select: { userId: true },
    });

    if (!existing) {
        res.status(404).json({ error: "Donor profile not found" });
        return;
    }

    const parsed = parseAdminDonorUpdate(req.body);
    if (!parsed.ok) {
        res.status(400).json({ error: parsed.error });
        return;
    }

    const updated = await prisma.userProfile.update({
        where: { userId: existing.userId },
        data: {
            ...parsed.data,
            updatedAt: new Date().toISOString(),
        },
        select: donorDetailSelect,
    });

    res.status(200).json({ status: "success", data: presentAdminDonor(updated, true) });
});

const deleteAdminDonor = asyncHandler(async (req, res) => {
    const existing = await prisma.userProfile.findUnique({
        where: { userId: req.params.userId },
        select: { userId: true },
    });

    if (!existing) {
        res.status(404).json({ error: "Donor profile not found" });
        return;
    }

    await prisma.userProfile.delete({ where: { userId: existing.userId } });
    res.status(200).json({ status: "success", message: "Donor profile deleted" });
});

export {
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
};
