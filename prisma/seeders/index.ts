import { seedStudioCategory } from "./studioCategory";
import { seedAboutSection } from "./aboutSection";
import { seedStudios } from "./studio";
import { seedVouchers } from "./voucher";
import prisma from "../../src/lib/db";

const main = async () => {
  try {
    await seedStudioCategory();
    await seedAboutSection();
    await seedStudios();
    await seedVouchers();
  } catch (error) {
    console.error("Error during seeding:", error);
  } finally {
    await prisma.$disconnect();
  }
};

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
