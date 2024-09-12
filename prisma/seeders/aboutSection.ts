import prisma from "../../src/lib/db";

export const seedAboutSection = async () => {
  try {
    const aboutSections = [
      {
        title: "Superior Facilities",
        description: JSON.stringify([
          "Professional lighting: with studio lights can be arranged and controlled, we ensure optimal lighting for each photo taking.",
          "BACKGROUND VARIED: From the classic background to a more contemporary background, we provide various background options to meet your conceptual and aesthetic needs.",
          "Quality Photography Equipment: from the professional camera to additional accessories such as tripods and reflectors, we provide photography equipment required to create impressive photos.",
        ]),
      },
      {
        title: "Benefits with Us",
        description: JSON.stringify([
          "Unlimited creativity: here, you have the freedom to explore various concepts and creative ideas without limits.",
          "Guaranteed Professionalism: With a team of experienced photographers and complete facilities, we guarantee professional and high-quality photos.",
          "Satisfactory Customer Experience: Customer satisfaction is our top priority. We are committed to providing a photography experience that is unforgettable with friendly and quality service.",
        ]),
      },
      {
        title: "Our Service",
        description: JSON.stringify([
          "Special Photography Session: Whether you are looking for a personal portrait, family, or product photo shoot, we are ready to help you realize it with stunning results.",
          "Editing and Printing: After the photo shoot is finished, we also provide editing and printing services to ensure the final results match your expectations.",
        ]),
      },
    ];

    let anyNewSectionsAdded = false;

    for (const section of aboutSections) {
      const existingSection = await prisma.aboutSection.findFirst({
        where: { title: section.title },
      });

      if (!existingSection) {
        await prisma.aboutSection.create({
          data: section,
        });
        console.log(`Added about section: ${section.title}`);
        anyNewSectionsAdded = true;
      } else {
        console.log(
          `About section with title "${section.title}" already exists.`
        );
      }
    }

    if (anyNewSectionsAdded) {
      console.log("Seeding AboutSection complete!");
    } else {
      console.log("No new AboutSection records were added.");
    }
  } catch (error) {
    console.error("Error seeding AboutSection:", error);
  }
};
