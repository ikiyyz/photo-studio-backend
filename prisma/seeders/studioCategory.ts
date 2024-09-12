import prisma from "../../src/lib/db";

export const seedStudioCategory = async () => {
  const categories = [
    {
      name: "Small Studio",
      slug: "small-studio",
    },
    {
      name: "Medium Studio",
      slug: "medium-studio",
    },
    {
      name: "Large Studio",
      slug: "large-studio",
    },
  ];

  let anyNewCategoriesAdded = false;

  for (const category of categories) {
    const existingCategory = await prisma.studioCategory.findUnique({
      where: {
        slug: category.slug,
      },
    });

    if (!existingCategory) {
      await prisma.studioCategory.create({
        data: category,
      });
      console.log(`Added category with slug: ${category.slug}`);
      anyNewCategoriesAdded = true;
    } else {
      console.log(`Category with slug: ${category.slug} already exists`);
    }
  }

  if (anyNewCategoriesAdded) {
    console.log("Seeding StudioCategory complete!");
  } else {
    console.log("No new StudioCategory records were added.");
  }
};
