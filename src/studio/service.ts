import prisma from "../lib/db";

interface Schedule {
  available: boolean;
}

interface CreateStudioData {
  name: string;
  slug: string;
  capacity?: string;
  inclusions?: string;
  images: string[];
  categoryId: string;
  pricePerSession: number;
  extraPersonCharge?: number;
  printCost?: number;
  openingHours: string;
  duration?: number;
  schedules: Schedule[];
}

export async function getStudios() {
  try {
    return await prisma.studio.findMany({
      include: {
        schedules: true,
        category: true,
      },
    });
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
        category: true,
      },
    });
    if (!studio) throw new Error("Studio not found");
    return studio;
  } catch (error) {
    console.error("Error fetching studio:", error);
    throw new Error("Error fetching studio");
  }
}

export async function getStudioBySlug(slug: string) {
  try {
    const studio = await prisma.studio.findUnique({
      where: { slug },
      include: {
        category: true,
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
    const schedules = await prisma.schedule.findMany({
      where: { studioId },
    });

    return schedules;
  } catch (error) {
    console.error("Error fetching schedules:", error);
    throw new Error("Error fetching schedules");
  }
}

export async function createStudio(data: CreateStudioData) {
  try {
    const category = await prisma.studioCategory.findUnique({
      where: { id: data.categoryId },
    });

    if (!category) {
      throw new Error("Category not found");
    }
    const schedules = data.schedules.map((schedule) => ({
      available: schedule.available,
    }));

    return await prisma.studio.create({
      data: {
        name: data.name,
        slug: data.slug,
        capacity: data.capacity,
        inclusions: data.inclusions,
        images: data.images,
        categoryId: data.categoryId,
        pricePerSession: data.pricePerSession,
        extraPersonCharge: data.extraPersonCharge,
        printCost: data.printCost,
        openingHours: data.openingHours,
        duration: data.duration,
        schedules: {
          createMany: { data: schedules },
        },
      },
      include: {
        schedules: true,
        category: true,
      },
    });
  } catch (error) {
    console.error("Error creating studio:", error);
    throw new Error("Error creating studio");
  }
}

export async function updateStudio(
  id: string,
  data: {
    name?: string;
    slug?: string;
    capacity?: string;
    inclusions?: string;
    images?: string[];
    categoryId?: string;
    pricePerSession?: number;
    extraPersonCharge?: number;
    printCost?: number;
    openingHours?: string;
    duration?: number;
    schedules?: Schedule[];
  }
) {
  try {
    return await prisma.studio.update({
      where: { id },
      data: {
        name: data.name,
        slug: data.slug,
        capacity: data.capacity,
        inclusions: data.inclusions,
        images: data.images,
        categoryId: data.categoryId,
        pricePerSession: data.pricePerSession,
        extraPersonCharge: data.extraPersonCharge,
        printCost: data.printCost,
        openingHours: data.openingHours,
        duration: data.duration,
      },
      include: { schedules: true, category: true },
    });
  } catch (error) {
    console.error("Error updating studio:", error);
    throw new Error("Error updating studio");
  }
}

export async function deleteStudio(id: string) {
  try {
    await prisma.paymentReminder.deleteMany({
      where: { booking: { schedule: { studioId: id } } },
    });

    await prisma.bookingConfirmation.deleteMany({
      where: { booking: { schedule: { studioId: id } } },
    });

    await prisma.booking.deleteMany({
      where: { schedule: { studioId: id } },
    });

    await prisma.schedule.deleteMany({ where: { studioId: id } });

    await prisma.studio.delete({ where: { id } });
  } catch (error) {
    console.error("Error deleting studio:", error);
    throw new Error("Error deleting studio");
  }
}

export async function isStudioAvailable(
  studioId: string
): Promise<{ available: boolean; message: string }> {
  try {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    const schedules = await prisma.schedule.findMany({
      where: {
        studioId,
        createdAt: { gte: today },
        available: true,
      },
    });

    if (schedules.length > 0) {
      return {
        available: true,
        message: "Studio tersedia untuk booking saat ini",
      };
    } else {
      return {
        available: false,
        message: "Studio tidak tersedia untuk booking saat ini",
      };
    }
  } catch (error) {
    console.error("Error checking studio availability:", error);
    throw new Error("Error checking studio availability");
  }
}

export async function getStudiosByCategory(slug: string) {
  try {
    const category = await prisma.studioCategory.findUnique({
      where: { slug },
    });

    if (!category) throw new Error("Category not found");

    return await prisma.studio.findMany({
      where: { categoryId: category.id },
      include: { schedules: true, category: true },
    });
  } catch (error) {
    console.error("Error fetching studios by category:", error);
    throw new Error("Error fetching studios by category");
  }
}
