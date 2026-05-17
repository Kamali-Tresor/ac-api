import "dotenv/config";
import { PrismaClient } from "../generated/prisma/client.js";
import { PrismaPg } from "@prisma/adapter-pg";
const adapter = new PrismaPg({
    connectionString: process.env["DATABASE_URL"],
});
const prisma = new PrismaClient({ adapter });
async function main() {
    console.log("🌱 Seeding...");
    await prisma.booking.deleteMany();
    await prisma.listing.deleteMany();
    await prisma.user.deleteMany();
    //   Create Users with upsert
    // Create listings with createMany (or create if you need ids)
    // Create Bookings
    console.log("✅ Seeding complete!");
}
