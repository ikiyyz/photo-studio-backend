import express, { Request, Response } from "express";
import {
  getStudios,
  getStudioById,
  getSchedulesByStudioId,
  createStudio,
  updateStudio,
  deleteStudio,
  isStudioAvailable,
  getStudiosByCategory,
  getStudioBySlug,
} from "./service";

const router = express.Router();

router.get("/studios", async (req: Request, res: Response) => {
  try {
    const studios = await getStudios();
    res.json(studios);
  } catch (error) {
    console.error("Error fetching studios:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

router.get("/studio/:slug", async (req: Request, res: Response) => {
  const { slug } = req.params;

  try {
    const studio = await getStudioBySlug(slug);

    if (studio) {
      const schedules = await getSchedulesByStudioId(studio.id);
      res.json(schedules);
    } else {
      res.status(404).json({ message: "Studio not found" });
    }
  } catch (error) {
    console.error("Error fetching schedules by studio slug:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

router.get("/studios/category/:slug", async (req: Request, res: Response) => {
  const { slug } = req.params;
  try {
    const studios = await getStudiosByCategory(slug);
    res.json(studios);
  } catch (error) {
    console.error("Error fetching studios by category:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

router.get("/studios/:id", async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    const studio = await getStudioById(id);
    res.json(studio);
  } catch (error) {
    console.error("Error fetching studio:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

router.get("/studios/:id/schedules", async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    const schedules = await getSchedulesByStudioId(id);
    res.json(schedules);
  } catch (error) {
    console.error("Error fetching schedules:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

router.post("/studios", async (req: Request, res: Response) => {
  const {
    name,
    slug,
    capacity,
    inclusions,
    images,
    categoryId,
    pricePerSession,
    extraPersonCharge,
    printCost,
    openingHours,
    duration,
    schedules,
  } = req.body;

  try {
    const studio = await createStudio({
      name,
      slug,
      capacity,
      inclusions,
      images,
      categoryId,
      pricePerSession,
      extraPersonCharge,
      printCost,
      openingHours,
      duration,
      schedules,
    });
    res.json(studio);
  } catch (error) {
    console.error("Error creating studio:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

router.put("/studios/:id", async (req: Request, res: Response) => {
  const { id } = req.params;
  const {
    name,
    slug,
    capacity,
    inclusions,
    images,
    categoryId,
    pricePerSession,
    extraPersonCharge,
    printCost,
    openingHours,
    duration,
  } = req.body;
  try {
    const updatedStudio = await updateStudio(id, {
      name,
      slug,
      capacity,
      inclusions,
      images,
      categoryId,
      pricePerSession,
      extraPersonCharge,
      printCost,
      openingHours,
      duration,
    });
    res.json(updatedStudio);
  } catch (error) {
    console.error("Error updating studio:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

router.delete("/studios/:id", async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    await deleteStudio(id);
    res.status(204).end();
  } catch (error) {
    console.error("Error deleting studio:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

router.get(
  "/studios/:studioId/availability",
  async (req: Request, res: Response) => {
    const { studioId } = req.params;
    const { date, time } = req.query;
    try {
      const { available, message } = await isStudioAvailable(studioId);
      res.json({ available, message });
    } catch (error) {
      console.error("Error checking studio availability:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  }
);

export default router;
