import { Prisma } from "../generated/prisma/client.ts";
import { prisma } from "../config/db.js";
import {
    presentDonor,
    parseDonorUpsert,
    parseDonorPatch,
    parseAvailability,
    parseVerification,
    parseDonorSearch,
} from "../utils/donorHelper.js";

const publicSelect = {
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
    user: { select: { name: true } },
};

const privateSelect = {
    ...publicSelect,
    medicalNotes: true,
};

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

const sendDonor = (res, status, profile, includeMedicalNotes) => {
    res.status(status).json({
        status: "success",
        data: presentDonor(profile, { includeMedicalNotes }),
    });
};

const findMyProfile = (userId, select) => {
    return prisma.userProfile.findUnique({
        where: { userId },
        select,
    });
};

const getMyDonor = asyncHandler(async (req, res) => {
    const profile = await findMyProfile(req.user.id, privateSelect);
    if (!profile) {
        res.status(404).json({ error: "Donor profile not found" });
        return;
    }

    sendDonor(res, 200, profile, true);
});

const upsertMyDonor = asyncHandler(async (req, res) => {
    const parsed = parseDonorUpsert(req.body);
    if (!parsed.ok) {
        res.status(400).json({ error: parsed.error });
        return;
    }

    const existing = await prisma.userProfile.findUnique({
        where: { userId: req.user.id },
        select: { userId: true },
    });

    const updatedAt = new Date().toISOString();

    if (!existing) {
        const created = await prisma.userProfile.create({
            data: {
                userId: req.user.id,
                ...parsed.data,
                verificationStatus: "PENDING",
                isAvailable: true,
                donationCount: 0,
                updatedAt,
            },
            select: privateSelect,
        });

        sendDonor(res, 201, created, true);
        return;
    }

    const updated = await prisma.userProfile.update({
        where: { userId: req.user.id },
        data: {
            ...parsed.data,
            updatedAt,
        },
        select: privateSelect,
    });

    sendDonor(res, 200, updated, true);
});

const updateMyDonor = asyncHandler(async (req, res) => {
    const parsed = parseDonorPatch(req.body);
    if (!parsed.ok) {
        res.status(400).json({ error: parsed.error });
        return;
    }

    const existing = await findMyProfile(req.user.id, { userId: true });
    if (!existing) {
        res.status(404).json({ error: "Donor profile not found" });
        return;
    }

    const updated = await prisma.userProfile.update({
        where: { userId: req.user.id },
        data: {
            ...parsed.data,
            updatedAt: new Date().toISOString(),
        },
        select: privateSelect,
    });

    sendDonor(res, 200, updated, true);
});

const updateMyAvailability = asyncHandler(async (req, res) => {
    const parsed = parseAvailability(req.body);
    if (!parsed.ok) {
        res.status(400).json({ error: parsed.error });
        return;
    }

    const existing = await findMyProfile(req.user.id, { userId: true });
    if (!existing) {
        res.status(404).json({ error: "Donor profile not found" });
        return;
    }

    const updated = await prisma.userProfile.update({
        where: { userId: req.user.id },
        data: {
            isAvailable: parsed.isAvailable,
            updatedAt: new Date().toISOString(),
        },
        select: privateSelect,
    });

    sendDonor(res, 200, updated, true);
});

const deleteMyDonor = asyncHandler(async (req, res) => {
    const existing = await findMyProfile(req.user.id, { userId: true });
    if (!existing) {
        res.status(404).json({ error: "Donor profile not found" });
        return;
    }

    await prisma.userProfile.delete({
        where: { userId: req.user.id },
    });

    res.status(200).json({
        status: "success",
        message: "Donor profile deleted",
    });
});

const buildDonorWhere = ({ bloodType, city, area, availableOnly }) => {
    const where = {};

    if (bloodType) where.bloodType = bloodType;
    if (city) where.city = { equals: city, mode: "insensitive" };
    if (area) where.area = { equals: area, mode: "insensitive" };
    if (availableOnly) where.isAvailable = true;

    return where;
};

const radiusFilters = ({ bloodType, city, area, availableOnly }) => {
    const parts = [
        Prisma.sql`dp."latitude" IS NOT NULL`,
        Prisma.sql`dp."longitude" IS NOT NULL`,
    ];

    if (bloodType) parts.push(Prisma.sql`dp."bloodType" = ${bloodType}`);
    if (city) parts.push(Prisma.sql`LOWER(dp."city") = LOWER(${city})`);
    if (area) parts.push(Prisma.sql`LOWER(dp."area") = LOWER(${area})`);
    if (availableOnly) parts.push(Prisma.sql`dp."is_available" = TRUE`);

    return Prisma.join(parts, " AND ");
};

const distanceSql = (lat, lng) => Prisma.sql`
    (
        6371 * acos(
            LEAST(1.0, GREATEST(-1.0,
                cos(radians(${lat})) * cos(radians(dp."latitude"))
                * cos(radians(dp."longitude") - radians(${lng}))
                + sin(radians(${lat})) * sin(radians(dp."latitude"))
            ))
        )
    )
`;

const searchWithinRadius = async ({ bloodType, city, area, availableOnly, geo, page, limit }) => {
    const filters = () => radiusFilters({ bloodType, city, area, availableOnly });
    const distance = () => distanceSql(geo.lat, geo.lng);
    const offset = (page - 1) * limit;

    const rows = await prisma.$queryRaw`
        SELECT
            "userId",
            "bloodType",
            "area",
            "city",
            "latitude",
            "longitude",
            "phonePublic",
            "verificationStatus",
            "lastDonatedAt",
            "isAvailable",
            "donationCount",
            "updatedAt",
            "name",
            "distanceKm"
        FROM (
            SELECT
                dp."userId",
                dp."bloodType",
                dp."area",
                dp."city",
                dp."latitude",
                dp."longitude",
                dp."phonePublic",
                dp."verificationStatus"::text AS "verificationStatus",
                dp."last_donated_at" AS "lastDonatedAt",
                dp."is_available" AS "isAvailable",
                dp."donationCount",
                dp."updatedAt",
                u."name" AS "name",
                ${distance()} AS "distanceKm"
            FROM "donor_profiles" dp
            INNER JOIN "users" u ON u."id" = dp."userId"
            WHERE ${filters()}
        ) nearby
        WHERE "distanceKm" <= ${geo.radiusKm}
        ORDER BY "distanceKm" ASC, "userId" ASC
        LIMIT ${limit} OFFSET ${offset}
    `;

    const countRows = await prisma.$queryRaw`
        SELECT COUNT(*)::int AS "total"
        FROM (
            SELECT ${distance()} AS "distanceKm"
            FROM "donor_profiles" dp
            WHERE ${filters()}
        ) nearby
        WHERE "distanceKm" <= ${geo.radiusKm}
    `;

    return {
        rows,
        total: Number(countRows[0]?.total ?? 0),
    };
};

const searchDonors = asyncHandler(async (req, res) => {
    const parsed = parseDonorSearch(req.query);
    if (!parsed.ok) {
        res.status(400).json({ error: parsed.error });
        return;
    }

    const { page, limit, bloodType, city, area, availableOnly, geo } = parsed;

    if (geo) {
        const { rows, total } = await searchWithinRadius({
            bloodType,
            city,
            area,
            availableOnly,
            geo,
            page,
            limit,
        });

        res.status(200).json({
            status: "success",
            data: {
                donors: rows.map((row) => presentDonor(row)),
                page,
                limit,
                total,
            },
        });
        return;
    }

    const where = buildDonorWhere({ bloodType, city, area, availableOnly });
    const [total, profiles] = await Promise.all([
        prisma.userProfile.count({ where }),
        prisma.userProfile.findMany({
            where,
            select: publicSelect,
            orderBy: [{ updatedAt: "desc" }, { userId: "asc" }],
            skip: (page - 1) * limit,
            take: limit,
        }),
    ]);

    res.status(200).json({
        status: "success",
        data: {
            donors: profiles.map((profile) => presentDonor(profile)),
            page,
            limit,
            total,
        },
    });
});

const getDonor = asyncHandler(async (req, res) => {
    const profile = await prisma.userProfile.findUnique({
        where: { userId: req.params.userId },
        select: publicSelect,
    });

    if (!profile) {
        res.status(404).json({ error: "Donor profile not found" });
        return;
    }

    sendDonor(res, 200, profile, false);
});

const updateDonorVerification = asyncHandler(async (req, res) => {
    const parsed = parseVerification(req.body);
    if (!parsed.ok) {
        res.status(400).json({ error: parsed.error });
        return;
    }

    const existing = await prisma.userProfile.findUnique({
        where: { userId: req.params.userId },
        select: { userId: true },
    });

    if (!existing) {
        res.status(404).json({ error: "Donor profile not found" });
        return;
    }

    const updated = await prisma.userProfile.update({
        where: { userId: req.params.userId },
        data: {
            verificationStatus: parsed.verificationStatus,
            updatedAt: new Date().toISOString(),
        },
        select: publicSelect,
    });

    sendDonor(res, 200, updated, false);
});

export {
    getMyDonor,
    upsertMyDonor,
    updateMyDonor,
    updateMyAvailability,
    deleteMyDonor,
    searchDonors,
    getDonor,
    updateDonorVerification,
};
