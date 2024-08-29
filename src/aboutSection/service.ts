import prisma from "../lib/db";

export const getAboutSections = async () => {
  try {
    return await prisma.aboutSection.findMany();
  } catch (error) {
    throw new Error("Gagal mengambil data About Us");
  }
};

export const getAboutSectionById = async (id: string) => {
  try {
    const section = await prisma.aboutSection.findUnique({
      where: { id },
    });
    if (section) {
      return {
        ...section,
        description: JSON.parse(section.description),
      };
    }
    return null;
  } catch (error) {
    throw new Error("Gagal mengambil data About Us berdasarkan ID");
  }
};

export const createAboutSection = async (
  title: string,
  description: string[]
) => {
  try {
    return await prisma.aboutSection.create({
      data: {
        title,
        description: JSON.stringify(description),
      },
    });
  } catch (error) {
    throw new Error("Gagal menambahkan data About Us");
  }
};
