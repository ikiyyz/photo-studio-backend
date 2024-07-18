import prisma from "../lib/db";

interface CreateStudioCategoryData {
  name: string;
  slug: string;
}

export async function getStudioCategories() {
  try {
    return await prisma.studioCategory.findMany();
  } catch (error) {
    console.error("Error fetching studio categories:", error);
    throw new Error("Error fetching studio categories");
  }
}

export async function getStudioCategoryById(id: string) {
  try {
    const category = await prisma.studioCategory.findUnique({ where: { id } });
    if (!category) throw new Error("Category not found");
    return category;
  } catch (error) {
    console.error("Error fetching studio category:", error);
    throw new Error("Error fetching studio category");
  }
}

export async function getStudioCategoryBySlug(slug: string) {
  try {
    const category = await prisma.studioCategory.findUnique({
      where: { slug },
    });
    if (!category) throw new Error("Category not found");
    return category;
  } catch (error) {
    console.error("Error fetching studio category by slug:", error);
    throw new Error("Error fetching studio category by slug");
  }
}

export async function createStudioCategory(data: CreateStudioCategoryData) {
  try {
    return await prisma.studioCategory.create({ data });
  } catch (error) {
    console.error("Error creating studio category:", error);
    throw new Error("Error creating studio category");
  }
}

export async function updateStudioCategory(
  id: string,
  data: Partial<CreateStudioCategoryData>
) {
  try {
    return await prisma.studioCategory.update({
      where: { id },
      data,
    });
  } catch (error) {
    console.error("Error updating studio category:", error);
    throw new Error("Error updating studio category");
  }
}

export async function deleteStudioCategory(id: string) {
  try {
    await prisma.studioCategory.delete({ where: { id } });
  } catch (error) {
    console.error("Error deleting studio category:", error);
    throw new Error("Error deleting studio category");
  }
}
