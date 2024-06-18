import prisma from "../lib/db";

export async function getStudios() {
  try {
    const studios = await prisma.studio.findMany({
      include: {
        schedules: true,
      },
    });
    return studios;
  } catch (error) {
    console.error("Error fetching studios:", error);
    throw new Error("Error fetching studios");
  }
}

export async function getStudioById(id: string) {
  try {
    const studio = await prisma.studio.findUnique({
      where: { id },
      include: {
        schedules: true,
      },
    });

    if (!studio) {
      throw new Error("Studio not found");
    }

    return studio;
  } catch (error) {
    console.error("Error fetching studio:", error);
    throw new Error("Error fetching studio");
  }
}

export async function getSchedulesByStudioId(studioId: string) {
  try {
    const schedules = await prisma.studio.findUnique({
      where: { id: studioId },
      select: {
        schedules: true,
      },
    }).schedules;

    return schedules;
  } catch (error) {
    console.error("Error fetching schedules:", error);
    throw new Error("Error fetching schedules");
  }
}

export async function createStudio(data: {
  name: string;
  description?: string;
  images: string[];
  category: "STUDIO_BERDUA" | "STUDIO_BEREMPAT" | "STUDIO_BESAR";
  pricePerSession: number;
  openingHours: string;
}) {
  try {
    const studio = await prisma.studio.create({
      data: {
        name: data.name,
        description: data.description,
        images: data.images,
        category: data.category,
        pricePerSession: data.pricePerSession,
        openingHours: data.openingHours,
      },
    });
    return studio;
  } catch (error) {
    console.error("Error creating studio:", error);
    throw new Error("Error creating studio");
  }
}
