import prisma from "../../src/lib/db";

export const seedStudios = async () => {
  const studios = [
    {
      name: "STUDIO 1",
      slug: "studio-1",
      capacity: "Minimum 1 person, Maximum 3 people",
      inclusions: "5 edited photo files, 2 printed photos",
      categorySlug: "small-studio",
      pricePerSession: 100000,
      extraPersonCharge: 20000,
      printCost: 15000,
      duration: 15,
      openingHours: "10:00-19:00",
      images: [
        "https://github.com/AriaPramesta/foto-studio-frontend/blob/main/public/assets/image.png",
      ],
      schedules: {
        create: [
          {
            available: true,
          },
        ],
      },
    },
    {
      name: "STUDIO 2",
      slug: "studio-2",
      capacity: "Minimum 1 person, Maximum 3 people",
      inclusions: "5 edited photo files, 2 printed photos",
      categorySlug: "small-studio",
      pricePerSession: 100000,
      extraPersonCharge: 20000,
      printCost: 15000,
      duration: 15,
      openingHours: "10:00-19:00",
      images: [
        "https://github.com/AriaPramesta/foto-studio-frontend/blob/main/public/assets/image.png",
      ],
      schedules: {
        create: [
          {
            available: true,
          },
        ],
      },
    },
    {
      name: "STUDIO 3",
      slug: "studio-3",
      capacity: "Minimum 1 person, Maximum 3 people",
      inclusions: "5 edited photo files, 2 printed photos",
      categorySlug: "small-studio",
      pricePerSession: 100000,
      extraPersonCharge: 20000,
      printCost: 15000,
      duration: 15,
      openingHours: "10:00-19:00",
      images: [
        "https://github.com/AriaPramesta/foto-studio-frontend/blob/main/public/assets/image.png",
      ],
      schedules: {
        create: [
          {
            available: true,
          },
        ],
      },
    },
    {
      name: "STUDIO 4",
      slug: "studio-4",
      capacity: "Minimum 6 people, Maximum 8 people",
      inclusions: "15 edited photo files, 6 printed photos",
      categorySlug: "medium-studio",
      pricePerSession: 200000,
      extraPersonCharge: 35000,
      printCost: 25000,
      duration: 25,
      openingHours: "10:00-19:00",
      images: [
        "https://github.com/AriaPramesta/foto-studio-frontend/blob/main/public/assets/image.png",
      ],
      schedules: {
        create: [
          {
            available: true,
          },
        ],
      },
    },
    {
      name: "STUDIO 5",
      slug: "studio-5",
      capacity: "Minimum 6 people, Maximum 8 people",
      inclusions: "15 edited photo files, 6 printed photos",
      categorySlug: "medium-studio",
      pricePerSession: 200000,
      extraPersonCharge: 35000,
      printCost: 25000,
      duration: 25,
      openingHours: "10:00-19:00",
      images: [
        "https://github.com/AriaPramesta/foto-studio-frontend/blob/main/public/assets/image.png",
      ],
      schedules: {
        create: [
          {
            available: true,
          },
        ],
      },
    },
    {
      name: "STUDIO 6",
      slug: "studio-6",
      capacity: "Minimum 6 people, Maximum 8 people",
      inclusions: "15 edited photo files, 6 printed photos",
      categorySlug: "medium-studio",
      pricePerSession: 200000,
      extraPersonCharge: 35000,
      printCost: 25000,
      duration: 25,
      openingHours: "10:00-19:00",
      images: [
        "https://github.com/AriaPramesta/foto-studio-frontend/blob/main/public/assets/image.png",
      ],
      schedules: {
        create: [
          {
            available: true,
          },
        ],
      },
    },
    {
      name: "STUDIO 7",
      slug: "studio-7",
      capacity: "Minimum 10 people, Maximum 15 people",
      inclusions: "20 edited photo files, 12 printed photos",
      categorySlug: "large-studio",
      pricePerSession: 500000,
      extraPersonCharge: 45000,
      printCost: 40000,
      duration: 45,
      openingHours: "10:00-19:00",
      images: [
        "https://github.com/AriaPramesta/foto-studio-frontend/blob/main/public/assets/image.png",
      ],
      schedules: {
        create: [
          {
            available: true,
          },
        ],
      },
    },
    {
      name: "STUDIO 8",
      slug: "studio-8",
      capacity: "Minimum 10 people, Maximum 15 people",
      inclusions: "20 edited photo files, 12 printed photos",
      categorySlug: "large-studio",
      pricePerSession: 500000,
      extraPersonCharge: 45000,
      printCost: 40000,
      duration: 45,
      openingHours: "10:00-19:00",
      images: [
        "https://github.com/AriaPramesta/foto-studio-frontend/blob/main/public/assets/image.png",
      ],
      schedules: {
        create: [
          {
            available: true,
          },
        ],
      },
    },
    {
      name: "STUDIO 9",
      slug: "studio-9",
      capacity: "Minimum 10 people, Maximum 15 people",
      inclusions: "20 edited photo files, 12 printed photos",
      categorySlug: "large-studio",
      pricePerSession: 500000,
      extraPersonCharge: 45000,
      printCost: 40000,
      duration: 45,
      openingHours: "10:00-19:00",
      images: [
        "https://github.com/AriaPramesta/foto-studio-frontend/blob/main/public/assets/image.png",
      ],
      schedules: {
        create: [
          {
            available: true,
          },
        ],
      },
    },
  ];

  let anyNewStudiosAdded = false;

  try {
    for (const studio of studios) {
      const category = await prisma.studioCategory.findUnique({
        where: { slug: studio.categorySlug },
      });
      if (!category) {
        console.log(`Category with slug '${studio.categorySlug}' not found.`);
        continue;
      }

      const existingStudio = await prisma.studio.findUnique({
        where: { slug: studio.slug },
      });
      if (existingStudio) {
        console.log(`Studio with slug '${studio.slug}' already exists.`);
        continue;
      }

      await prisma.studio.create({
        data: {
          name: studio.name,
          slug: studio.slug,
          capacity: studio.capacity,
          inclusions: studio.inclusions,
          pricePerSession: studio.pricePerSession,
          extraPersonCharge: studio.extraPersonCharge,
          printCost: studio.printCost,
          duration: studio.duration,
          openingHours: studio.openingHours,
          images: studio.images,
          categoryId: category.id,
          schedules: {
            create: studio.schedules.create,
          },
        },
      });
      console.log(`Studio '${studio.name}' successfully added.`);
      anyNewStudiosAdded = true;
    }

    if (anyNewStudiosAdded) {
      console.log("All studio data successfully added.");
    } else {
      console.log("No new studio data was added.");
    }
  } catch (error) {
    console.error("Error occurred while adding studio data:", error);
  }
};
