import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client.ts";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

const adminUser = {
    name: process.env.SEED_ADMIN_NAME ?? "Yasir Ghafar",
    email: (process.env.SEED_ADMIN_EMAIL ?? "yasir896@gmail.com").trim().toLowerCase(),
    phone: process.env.SEED_ADMIN_PHONE ?? "03004822783",
    password: process.env.SEED_ADMIN_PASSWORD ?? "ppp7k72e",
};

async function main() {
    const hashedPassword = await bcrypt.hash(adminUser.password, 10);

    const user = await prisma.user.upsert({
        where: { email: adminUser.email },
        create: {
            name: adminUser.name,
            email: adminUser.email,
            phone: adminUser.phone,
            password: hashedPassword,
            userType: "admin",
        },
        update: {
            name: adminUser.name,
            phone: adminUser.phone,
            password: hashedPassword,
            userType: "admin",
        },
    });

    console.log(`Seeded admin user: ${user.name} <${user.email}> (${user.id})`);
    console.log("");
    console.log("Grant admin API access (blood banks, admin routes with user JWT):");
    console.log(`  ADMIN_EMAILS=${adminUser.email}`);
    console.log("");
    console.log("For POST /admin/login (CMS env login), set:");
    console.log(`  CMS_EMAIL=${adminUser.email}`);
    console.log(`  CMS_PASSWORD=<same as seed password>`);
}

main()
    .catch((error) => {
        console.error(error);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });