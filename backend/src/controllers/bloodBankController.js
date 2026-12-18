import { prisma } from "../config/db.js";

const MAX_LIMIT = 50;
const DEFAULT_LIMIT = 20;

const bloodBankSelect = {
    id: true,
    name: true,
    area: true,
    city: true,
    latitude: true,
    longitude: true,
    opensAt: true,
    closesAt: true,
    is24h: true,
    isActive: true,
};

const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/;

const asyncHandler = (fn) => async (req, res) => {
    try {
        await fn(req, res);
    } catch (error) {
        console.error(error);
        if (!res.headersSent) {
            res.status(500).json({ error: "Something went wrong" });
        }
    }
};

const formatTime = (value) => {
    if (!value) return null;
    return value.toISOString().slice(11, 19);
};

const presentBloodBank = (bank) => ({
    id: bank.id,
    name: bank.name,
    area: bank.area,
    city: bank.city,
    latitude: bank.latitude,
    longitude: bank.longitude,
    opensAt: formatTime(bank.opensAt),
    closesAt: formatTime(bank.closesAt),
    is24h: bank.is24h,
    isActive: bank.isActive,
});

const readPositiveInt = (value, fallback, max) => {
    if (value === undefined) return { value: fallback };
    if (typeof value !== "string" || !/^[0-9]+$/.test(value)) return { error: true };

    const number = Number(value);
    if (!Number.isInteger(number) || number < 1 || (max && number > max)) return { error: true };
    return { value: number };
};

const readOptionalString = (value, maxLength) => {
    if (value === undefined || value === "") return { value: "" };
    if (typeof value !== "string") return { error: true };
    return { value: value.trim().slice(0, maxLength) };
};

const parseRequiredString = (value, field, maxLength) => {
    if (typeof value !== "string" || !value.trim()) return { error: `${field} is required` };
    const trimmed = value.trim();
    if (trimmed.length > maxLength) return { error: `${field} must be ${maxLength} characters or fewer` };
    return { value: trimmed };
};

const parseOptionalCoordinate = (value, field, min, max) => {
    if (value === undefined || value === null || value === "") return { absent: true };
    const number = typeof value === "number" ? value : Number(value);
    if (!Number.isFinite(number) || number < min || number > max) {
        return { error: `${field} must be a number between ${min} and ${max}` };
    }
    return { value: number };
};

const parseTime = (value, field) => {
    if (value === undefined) return { absent: true };
    if (value === null || value === "") return { value: null };
    if (typeof value !== "string") return { error: `${field} must be a time string like HH:MM` };

    const match = value.trim().match(TIME_PATTERN);
    if (!match) return { error: `${field} must be a time string like HH:MM` };

    const seconds = match[3] ?? "00";
    return { value: new Date(`1970-01-01T${match[1]}:${match[2]}:${seconds}.000Z`) };
};

const parseBoolean = (value, field) => {
    if (value === undefined) return { absent: true };
    if (typeof value === "boolean") return { value };
    if (value === "true" || value === 1 || value === "1") return { value: true };
    if (value === "false" || value === 0 || value === "0") return { value: false };
    return { error: `${field} must be a boolean` };
};

const parseBloodBankBody = (body, { creating }) => {
    const source = body ?? {};
    const data = {};
    const errors = [];
    const has = (key) => Object.prototype.hasOwnProperty.call(source, key);

    if (creating || has("name")) {
        const name = parseRequiredString(source.name, "name", 120);
        if (name.error) errors.push(name.error);
        else data.name = name.value;
    }

    if (creating || has("area")) {
        const area = parseRequiredString(source.area, "area", 120);
        if (area.error) errors.push(area.error);
        else data.area = area.value;
    }

    if (creating || has("city")) {
        const city = parseRequiredString(source.city, "city", 80);
        if (city.error) errors.push(city.error);
        else data.city = city.value;
    }

    if (creating || has("latitude")) {
        const latitude = parseOptionalCoordinate(source.latitude, "latitude", -90, 90);
        if (latitude.error) errors.push(latitude.error);
        else if (!latitude.absent) data.latitude = latitude.value;
    }

    if (creating || has("longitude")) {
        const longitude = parseOptionalCoordinate(source.longitude, "longitude", -180, 180);
        if (longitude.error) errors.push(longitude.error);
        else if (!longitude.absent) data.longitude = longitude.value;
    }

    if (has("opensAt")) {
        const opensAt = parseTime(source.opensAt, "opensAt");
        if (opensAt.error) errors.push(opensAt.error);
        else if (!opensAt.absent) data.opensAt = opensAt.value;
    }

    if (has("closesAt")) {
        const closesAt = parseTime(source.closesAt, "closesAt");
        if (closesAt.error) errors.push(closesAt.error);
        else if (!closesAt.absent) data.closesAt = closesAt.value;
    }

    if (has("is24h")) {
        const is24h = parseBoolean(source.is24h, "is24h");
        if (is24h.error) errors.push(is24h.error);
        else if (!is24h.absent) data.is24h = is24h.value;
    }

    if (has("isActive")) {
        const isActive = parseBoolean(source.isActive, "isActive");
        if (isActive.error) errors.push(isActive.error);
        else if (!isActive.absent) data.isActive = isActive.value;
    }

    if (errors.length) return { ok: false, error: errors.join(". ") };
    if (!creating && !Object.keys(data).length) {
        return { ok: false, error: "Provide at least one field to update" };
    }

    return { ok: true, data };
};

const readActiveFilter = (value) => {
    if (value === undefined || value === "" || value === "true") return { value: true };
    if (value === "all") return { value: null };
    if (value === "false") return { value: false };
    return { error: true };
};

const listBloodBanks = asyncHandler(async (req, res) => {
    const page = readPositiveInt(req.query.page, 1);
    const limit = readPositiveInt(req.query.limit, DEFAULT_LIMIT, MAX_LIMIT);
    const city = readOptionalString(req.query.city, 80);
    const area = readOptionalString(req.query.area, 120);
    const search = readOptionalString(req.query.q, 80);
    const active = readActiveFilter(req.query.active);
    const errors = [];

    if (page.error) errors.push("page must be an integer of 1 or greater");
    if (limit.error) errors.push(`limit must be an integer between 1 and ${MAX_LIMIT}`);
    if (city.error) errors.push("city must be a string");
    if (area.error) errors.push("area must be a string");
    if (search.error) errors.push("q must be a string");
    if (active.error) errors.push("active must be true, false, or all");

    if (errors.length) {
        res.status(400).json({ error: errors.join(". ") });
        return;
    }

    const where = {};
    if (active.value !== null) where.isActive = active.value;
    if (city.value) where.city = { equals: city.value, mode: "insensitive" };
    if (area.value) where.area = { contains: area.value, mode: "insensitive" };
    if (search.value) {
        where.OR = [
            { name: { contains: search.value, mode: "insensitive" } },
            { city: { contains: search.value, mode: "insensitive" } },
            { area: { contains: search.value, mode: "insensitive" } },
        ];
    }

    const [total, bloodBanks] = await Promise.all([
        prisma.bloodBank.count({ where }),
        prisma.bloodBank.findMany({
            where,
            select: bloodBankSelect,
            orderBy: [{ city: "asc" }, { name: "asc" }],
            skip: (page.value - 1) * limit.value,
            take: limit.value,
        }),
    ]);

    res.status(200).json({
        status: "success",
        data: {
            bloodBanks: bloodBanks.map(presentBloodBank),
            page: page.value,
            limit: limit.value,
            total,
        },
    });
});

const getBloodBank = asyncHandler(async (req, res) => {
    const bloodBank = await prisma.bloodBank.findUnique({
        where: { id: req.params.id },
        select: bloodBankSelect,
    });

    if (!bloodBank) {
        res.status(404).json({ error: "Blood bank not found" });
        return;
    }

    res.status(200).json({ status: "success", data: presentBloodBank(bloodBank) });
});

const createBloodBank = asyncHandler(async (req, res) => {
    const parsed = parseBloodBankBody(req.body, { creating: true });
    if (!parsed.ok) {
        res.status(400).json({ error: parsed.error });
        return;
    }

    const created = await prisma.bloodBank.create({
        data: parsed.data,
        select: bloodBankSelect,
    });

    res.status(201).json({ status: "success", data: presentBloodBank(created) });
});

const updateBloodBank = asyncHandler(async (req, res) => {
    const existing = await prisma.bloodBank.findUnique({
        where: { id: req.params.id },
        select: { id: true },
    });

    if (!existing) {
        res.status(404).json({ error: "Blood bank not found" });
        return;
    }

    const parsed = parseBloodBankBody(req.body, { creating: false });
    if (!parsed.ok) {
        res.status(400).json({ error: parsed.error });
        return;
    }

    const updated = await prisma.bloodBank.update({
        where: { id: existing.id },
        data: parsed.data,
        select: bloodBankSelect,
    });

    res.status(200).json({ status: "success", data: presentBloodBank(updated) });
});

const deleteBloodBank = asyncHandler(async (req, res) => {
    const existing = await prisma.bloodBank.findUnique({
        where: { id: req.params.id },
        select: { id: true },
    });

    if (!existing) {
        res.status(404).json({ error: "Blood bank not found" });
        return;
    }

    await prisma.bloodBank.delete({ where: { id: existing.id } });
    res.status(200).json({ status: "success", message: "Blood bank deleted" });
});

export {
    listBloodBanks,
    getBloodBank,
    createBloodBank,
    updateBloodBank,
    deleteBloodBank,
};