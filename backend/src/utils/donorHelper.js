const WAIT_DAYS = 84; // 12 weeks
const DAY_MS = 24 * 60 * 60 * 1000;

const BLOOD_TYPES = {
    "A+": "A+",
    "A-": "A-",
    "B+": "B+",
    "B-": "B-",
    "AB+": "AB+",
    "AB-": "AB-",
    "O+": "O+",
    "O-": "O-",
    A_POS: "A+",
    A_NEG: "A-",
    B_POS: "B+",
    B_NEG: "B-",
    AB_POS: "AB+",
    AB_NEG: "AB-",
    O_POS: "O+",
    O_NEG: "O-",
};

const VERIFICATION_STATUSES = ["PENDING", "ID_CHECKED", "REJECTED"];
const MAX_LIMIT = 50;
const DEFAULT_LIMIT = 20;
const MAX_RADIUS_KM = 500;

const normalizeBloodType = (value) => {
    if (typeof value !== "string") return null;
    const key = value.trim().toUpperCase().replace(/\s+/g, "");
    return BLOOD_TYPES[key] ?? null;
};

const donorProfile = (profile) => {
    const donatedAt = profile.lastDonatedAt ? new Date(profile.lastDonatedAt) : null;
    const lastDonatedAt = donatedAt && !Number.isNaN(donatedAt.getTime()) ? donatedAt : null;
    const nextEligibleAt = lastDonatedAt
        ? new Date(lastDonatedAt.getTime() + WAIT_DAYS * DAY_MS)
        : null;
    const isEligible = Boolean(
        profile.isAvailable && (!nextEligibleAt || new Date() >= nextEligibleAt)
    );

    return {
        ...profile,
        lastDonatedAt,
        nextEligibleAt,
        isEligible,
    };
};

const presentDonor = (profile, { includeMedicalNotes = false } = {}) => {
    const enriched = donorProfile(profile);
    const donor = {
        userId: enriched.userId,
        name: enriched.user?.name ?? enriched.name ?? null,
        bloodType: enriched.bloodType,
        area: enriched.area,
        city: enriched.city,
        latitude: enriched.latitude,
        longitude: enriched.longitude,
        phonePublic: enriched.phonePublic,
        verificationStatus: enriched.verificationStatus,
        lastDonatedAt: enriched.lastDonatedAt,
        isAvailable: enriched.isAvailable,
        donationCount: enriched.donationCount,
        nextEligibleAt: enriched.nextEligibleAt,
        isEligible: enriched.isEligible,
        updatedAt: enriched.updatedAt,
    };

    if (includeMedicalNotes) {
        donor.medicalNotes = enriched.medicalNotes ?? null;
    }

    if (enriched.distanceKm != null && enriched.distanceKm !== "") {
        const distanceKm = Number(enriched.distanceKm);
        if (Number.isFinite(distanceKm)) {
            donor.distanceKm = Math.round(distanceKm * 100) / 100;
        }
    }

    return donor;
};

const hasOwn = (body, key) => Object.prototype.hasOwnProperty.call(body ?? {}, key);

const parsePlace = (value, label) => {
    if (typeof value !== "string" || !value.trim()) {
        return { error: `${label} is required` };
    }

    const trimmed = value.trim();
    if (trimmed.length > 80) {
        return { error: `${label} must be 80 characters or fewer` };
    }

    return { value: trimmed };
};

const parsePhone = (value) => {
    if (typeof value !== "string" || !value.trim()) {
        return { error: "phone is required" };
    }

    const phone = value.trim();
    if (!/^[0-9+\-()\s]{7,20}$/.test(phone)) {
        return { error: "phone must be 7 to 20 characters and contain only digits, spaces, +, -, or parentheses" };
    }

    return { value: phone };
};

const parseNotes = (value) => {
    if (value === undefined) return { absent: true };
    if (value === null) return { value: null };
    if (typeof value !== "string") return { error: "notes must be a string" };

    const notes = value.trim();
    if (!notes) return { value: null };
    if (notes.length > 2000) return { error: "notes must be 2000 characters or fewer" };

    return { value: notes };
};

const parseCoordinate = (value, { min, max, label }) => {
    if (value === undefined) return { state: "absent" };
    if (value === null || value === "") return { state: "empty" };

    const number = typeof value === "number" ? value : Number(value);
    if (!Number.isFinite(number) || number < min || number > max) {
        return { state: "invalid", error: `${label} must be a number between ${min} and ${max}` };
    }

    return { state: "ok", value: number };
};

const readCoordinates = (body) => {
    const latitudeKey = hasOwn(body, "latitude") ? "latitude" : hasOwn(body, "lat") ? "lat" : null;
    const longitudeKey = hasOwn(body, "longitude") ? "longitude" : hasOwn(body, "lng") ? "lng" : null;
    const provided = Boolean(latitudeKey || longitudeKey);

    if (!provided) return { provided: false };

    const latitude = parseCoordinate(latitudeKey ? body[latitudeKey] : undefined, {
        min: -90,
        max: 90,
        label: "latitude",
    });
    const longitude = parseCoordinate(longitudeKey ? body[longitudeKey] : undefined, {
        min: -180,
        max: 180,
        label: "longitude",
    });

    if (latitude.state === "invalid") return { error: latitude.error };
    if (longitude.state === "invalid") return { error: longitude.error };

    if (latitude.state === "ok" && longitude.state === "ok") {
        return { provided: true, latitude: latitude.value, longitude: longitude.value };
    }

    if (latitude.state === "empty" && longitude.state === "empty") {
        return { provided: true, latitude: null, longitude: null };
    }

    return { error: "latitude and longitude must both be provided" };
};

const readPhone = (body) => {
    if (hasOwn(body, "phonePublic")) return { provided: true, ...parsePhone(body.phonePublic) };
    if (hasOwn(body, "phone")) return { provided: true, ...parsePhone(body.phone) };
    return { provided: false };
};

const readNotes = (body) => {
    if (hasOwn(body, "medicalNotes")) return { provided: true, ...parseNotes(body.medicalNotes) };
    if (hasOwn(body, "notes")) return { provided: true, ...parseNotes(body.notes) };
    return { provided: false, ...parseNotes(undefined) };
};

const parseDonorUpsert = (body) => {
    const source = body ?? {};
    const bloodType = normalizeBloodType(source.bloodType);
    const area = parsePlace(source.area, "area");
    const city = parsePlace(source.city, "city");
    const phone = readPhone(source);
    const notes = readNotes(source);
    const coordinates = readCoordinates(source);
    const errors = [];

    if (!bloodType) {
        errors.push("bloodType must be one of A+, A-, B+, B-, AB+, AB-, O+, O-");
    }
    if (area.error) errors.push(area.error);
    if (city.error) errors.push(city.error);
    if (!phone.provided || phone.error) errors.push(phone.error || "phone is required");
    if (notes.error) errors.push(notes.error);
    if (coordinates.error) errors.push(coordinates.error);

    if (errors.length) return { ok: false, error: errors.join(". ") };

    return {
        ok: true,
        data: {
            bloodType,
            area: area.value,
            city: city.value,
            phonePublic: phone.value,
            medicalNotes: notes.value ?? null,
            latitude: coordinates.provided ? coordinates.latitude : null,
            longitude: coordinates.provided ? coordinates.longitude : null,
        },
    };
};

const parseDonorPatch = (body) => {
    const source = body ?? {};
    const data = {};
    const errors = [];

    if (hasOwn(source, "area")) {
        const area = parsePlace(source.area, "area");
        if (area.error) errors.push(area.error);
        else data.area = area.value;
    }

    if (hasOwn(source, "city")) {
        const city = parsePlace(source.city, "city");
        if (city.error) errors.push(city.error);
        else data.city = city.value;
    }

    const phone = readPhone(source);
    if (phone.provided) {
        if (phone.error) errors.push(phone.error);
        else data.phonePublic = phone.value;
    }

    const notes = readNotes(source);
    if (notes.provided) {
        if (notes.error) errors.push(notes.error);
        else data.medicalNotes = notes.value;
    }

    const coordinates = readCoordinates(source);
    if (coordinates.error) {
        errors.push(coordinates.error);
    } else if (coordinates.provided) {
        data.latitude = coordinates.latitude;
        data.longitude = coordinates.longitude;
    }

    if (errors.length) return { ok: false, error: errors.join(". ") };
    if (!Object.keys(data).length) {
        return { ok: false, error: "Provide at least one of area, city, phone, notes, latitude, longitude" };
    }

    return { ok: true, data };
};

const parseAvailability = (body) => {
    if (typeof body?.isAvailable !== "boolean") {
        return { ok: false, error: "isAvailable must be a boolean" };
    }

    return { ok: true, isAvailable: body.isAvailable };
};

const parseVerification = (body) => {
    const status = body?.verificationStatus ?? body?.status;
    if (!VERIFICATION_STATUSES.includes(status)) {
        return { ok: false, error: "verificationStatus must be PENDING, ID_CHECKED, or REJECTED" };
    }

    return { ok: true, verificationStatus: status };
};

const parsePositiveInt = (value, fallback, max) => {
    if (value === undefined) return { value: fallback };
    if (typeof value !== "string" || !/^[0-9]+$/.test(value)) return { error: true };

    const number = Number(value);
    if (!Number.isInteger(number) || number < 1 || (max && number > max)) return { error: true };

    return { value: number };
};

const parseQueryNumber = (value) => {
    if (typeof value !== "string" || !value.trim()) return { error: true };
    const number = Number(value);
    if (!Number.isFinite(number)) return { error: true };
    return { value: number };
};

const parseDonorSearch = (query) => {
    const source = query ?? {};
    const errors = [];

    const page = parsePositiveInt(source.page, 1);
    const limit = parsePositiveInt(source.limit, DEFAULT_LIMIT, MAX_LIMIT);
    if (page.error) errors.push("page must be an integer of 1 or greater");
    if (limit.error) errors.push(`limit must be an integer between 1 and ${MAX_LIMIT}`);

    let bloodType;
    if (source.bloodType !== undefined) {
        if (typeof source.bloodType !== "string") {
            errors.push("bloodType must be one of A+, A-, B+, B-, AB+, AB-, O+, O-");
        } else {
            bloodType = normalizeBloodType(source.bloodType);
            if (!bloodType) errors.push("bloodType must be one of A+, A-, B+, B-, AB+, AB-, O+, O-");
        }
    }

    let city;
    if (source.city !== undefined) {
        if (typeof source.city !== "string") errors.push("city must be a string");
        else city = source.city.trim() || undefined;
    }

    let area;
    if (source.area !== undefined) {
        if (typeof source.area !== "string") errors.push("area must be a string");
        else area = source.area.trim() || undefined;
    }

    let availableOnly = false;
    if (source.availableOnly !== undefined) {
        if (typeof source.availableOnly !== "string") {
            errors.push("availableOnly must be true or false");
        } else {
            const flag = source.availableOnly.toLowerCase();
            if (flag !== "true" && flag !== "false") errors.push("availableOnly must be true or false");
            availableOnly = flag === "true";
        }
    }

    const geoProvided = source.lat !== undefined || source.lng !== undefined || source.radiusKm !== undefined;
    let geo = null;
    if (geoProvided) {
        if (source.lat === undefined || source.lng === undefined || source.radiusKm === undefined) {
            errors.push("lat, lng, and radiusKm are required together");
        } else {
            const lat = parseQueryNumber(source.lat);
            const lng = parseQueryNumber(source.lng);
            const radiusKm = parseQueryNumber(source.radiusKm);

            if (lat.error || lat.value < -90 || lat.value > 90) {
                errors.push("lat must be a number between -90 and 90");
            }
            if (lng.error || lng.value < -180 || lng.value > 180) {
                errors.push("lng must be a number between -180 and 180");
            }
            if (radiusKm.error || radiusKm.value <= 0 || radiusKm.value > MAX_RADIUS_KM) {
                errors.push(`radiusKm must be greater than 0 and at most ${MAX_RADIUS_KM}`);
            }

            if (!lat.error && !lng.error && !radiusKm.error && lat.value >= -90 && lat.value <= 90 && lng.value >= -180 && lng.value <= 180 && radiusKm.value > 0 && radiusKm.value <= MAX_RADIUS_KM) {
                geo = { lat: lat.value, lng: lng.value, radiusKm: radiusKm.value };
            }
        }
    }

    if (errors.length) return { ok: false, error: errors.join(". ") };

    return {
        ok: true,
        page: page.value,
        limit: limit.value,
        bloodType,
        city,
        area,
        availableOnly,
        geo,
    };
};

export {
    donorProfile,
    presentDonor,
    normalizeBloodType,
    parseDonorUpsert,
    parseDonorPatch,
    parseAvailability,
    parseVerification,
    parseDonorSearch,
};
