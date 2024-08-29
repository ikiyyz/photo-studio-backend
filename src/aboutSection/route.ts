import express, { Request, Response } from "express";
import {
  getAboutSections,
  createAboutSection,
  getAboutSectionById,
} from "./service";

const router = express.Router();

router.get("/about-sections", async (req: Request, res: Response) => {
  try {
    const aboutSections = await getAboutSections();
    res.json(aboutSections);
  } catch (error) {
    console.error("Error fetching About Us sections:", error);
    res
      .status(500)
      .json({ error: "Terjadi kesalahan saat mengambil data About Us" });
  }
});

router.get("/about-sections/:id", async (req: Request, res: Response) => {
  const { id } = req.params;

  try {
    const aboutSection = await getAboutSectionById(id);
    if (aboutSection) {
      res.json(aboutSection);
    } else {
      res.status(404).json({ error: "Section tidak ditemukan" });
    }
  } catch (error) {
    console.error("Error fetching About Us section by id:", error);
    res
      .status(500)
      .json({ error: "Terjadi kesalahan saat mengambil data About Us" });
  }
});

router.post("/about-sections", async (req: Request, res: Response) => {
  const { title, description } = req.body;

  if (!title || !description || !Array.isArray(description)) {
    return res.status(400).json({
      error: "Field title dan description harus diisi dengan format yang benar",
    });
  }

  try {
    const newAboutSection = await createAboutSection(title, description);
    res.status(201).json(newAboutSection);
  } catch (error) {
    console.error("Error creating About Us section:", error);
    res
      .status(500)
      .json({ error: "Terjadi kesalahan saat menambahkan data About Us" });
  }
});

export default router;
