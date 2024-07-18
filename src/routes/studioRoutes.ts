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
} from "../service/studioService";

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
    description,
    images,
    categoryId,
    pricePerSession,
    openingHours,
    schedules,
  } = req.body;

  try {
    const studio = await createStudio({
      name,
      description,
      images,
      categoryId,
      pricePerSession,
      openingHours,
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
    description,
    images,
    categoryId,
    pricePerSession,
    openingHours,
  } = req.body;
  try {
    const updatedStudio = await updateStudio(id, {
      name,
      description,
      images,
      categoryId,
      pricePerSession,
      openingHours,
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
    res.json({ message: "Studio deleted successfully" });
  } catch (error) {
    console.error("Error deleting studio:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

router.get("/studios/:id/availability", async (req: Request, res: Response) => {
  const { id } = req.params;

  try {
    const result = await isStudioAvailable(id);
    res.json(result);
  } catch (error) {
    console.error("Error checking studio availability:", error);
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

export default router;
