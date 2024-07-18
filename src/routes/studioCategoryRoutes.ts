import express, { Request, Response } from "express";
import {
  createStudioCategory,
  getStudioCategories,
  getStudioCategoryById,
  getStudioCategoryBySlug,
  updateStudioCategory,
  deleteStudioCategory,
} from "../service/studioCategoryService";

const router = express.Router();

router.post("/studio-categories", async (req: Request, res: Response) => {
  const { name, slug } = req.body;
  try {
    const newCategory = await createStudioCategory({ name, slug });
    res.status(201).json(newCategory);
  } catch (error) {
    console.error("Error creating studio category:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

router.get("/studio-categories", async (req: Request, res: Response) => {
  try {
    const categories = await getStudioCategories();
    res.json(categories);
  } catch (error) {
    console.error("Error fetching studio categories:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

router.get("/studio-categories/:id", async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    const category = await getStudioCategoryById(id);
    if (category) {
      res.json(category);
    } else {
      res.status(404).json({ message: "Studio category not found" });
    }
  } catch (error) {
    console.error("Error fetching studio category:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

router.get(
  "/studio-categories/slug/:slug",
  async (req: Request, res: Response) => {
    const { slug } = req.params;
    try {
      const category = await getStudioCategoryBySlug(slug);
      if (category) {
        res.json(category);
      } else {
        res.status(404).json({ message: "Studio category not found" });
      }
    } catch (error) {
      console.error("Error fetching studio category by slug:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  }
);

router.put("/studio-categories/:id", async (req: Request, res: Response) => {
  const { id } = req.params;
  const { name, slug } = req.body;
  try {
    const updatedCategory = await updateStudioCategory(id, { name, slug });
    res.json(updatedCategory);
  } catch (error) {
    console.error("Error updating studio category:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

router.delete("/studio-categories/:id", async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    await deleteStudioCategory(id);
    res.json({ message: "Studio category deleted successfully" });
  } catch (error) {
    console.error("Error deleting studio category:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

export default router;
