import express, { Request, Response } from "express";
import {
  createSchedule,
  getAllSchedules,
  getScheduleById,
  updateSchedule,
  deleteSchedule,
} from "../service/scheduleService";

const router = express.Router();

router.get("/schedules", async (req: Request, res: Response) => {
  try {
    const schedules = await getAllSchedules();
    res.json(schedules);
  } catch (error) {
    console.error("Error fetching schedules:", error);

    res.status(500).json({ message: "Internal server error" });
  }
});

router.get("/schedules/:id", async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    const schedule = await getScheduleById(id);
    res.json(schedule);
  } catch (error) {
    console.error("Error fetching schedule:", error);

    res.status(500).json({ message: "Internal server error" });
  }
});

router.post("/schedules", async (req: Request, res: Response) => {
  const { studioId, date, startTime, endTime, available } = req.body;
  try {
    const schedule = await createSchedule({
      studioId,
      date,
      startTime,
      endTime,
      available,
    });
    res.json(schedule);
  } catch (error) {
    console.error("Error creating schedule:", error);

    res.status(500).json({ message: "Internal server error" });
  }
});

router.put("/schedules/:id", async (req: Request, res: Response) => {
  const { id } = req.params;
  const { studioId, date, startTime, endTime, available } = req.body;
  try {
    const schedule = await updateSchedule(id, {
      studioId,
      date,
      startTime,
      endTime,
      available,
    });
    res.json(schedule);
  } catch (error) {
    console.error("Error updating schedule:", error);

    res.status(500).json({ message: "Internal server error" });
  }
});

router.delete("/schedules/:id", async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    await deleteSchedule(id);
    res.json({ message: "Schedule deleted successfully" });
  } catch (error) {
    console.error("Error deleting schedule:", error);

    res.status(500).json({ message: "Internal server error" });
  }
});

export default router;
