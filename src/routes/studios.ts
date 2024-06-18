import express, { Request, Response } from "express";
import {
  getStudios,
  getStudioById,
  getSchedulesByStudioId,
  createStudio,
} from "../service/studios.service";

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
    if (!studio) {
      return res.status(404).json({ message: "Studio not found" });
    }
    res.json(studio);
  } catch (error) {
    console.error("Error fetching studio:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

router.get("/studio/:id/schedules", async (req: Request, res: Response) => {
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
  const { name, description, images, category, pricePerSession, openingHours } =
    req.body;

  try {
    const newStudio = await createStudio({
      name,
      description,
      images,
      category,
      pricePerSession,
      openingHours,
    });
    res.status(201).json(newStudio);
  } catch (error) {
    console.error("Error creating studio:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

export default router;
