import { seedStudioCategory } from "./studioCategory";
import { seedAboutSection } from "./aboutSection";
import { seedStudios } from "./studio";
import prisma from "../../src/lib/db";

const main = async () => {
  try {
    await seedStudioCategory();
    await seedAboutSection();
    await seedStudios();
  } catch (error) {
    console.error("Error during seeding:", error);
  } finally {
    await prisma.$disconnect(); // Disconnect Prisma setelah semua proses selesai
  }
};

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
