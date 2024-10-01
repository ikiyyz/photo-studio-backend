import express, { Request, Response } from "express";
import { createReview, getReviewsByBookingId } from "../review/service";
import prisma from "../lib/db";

const router = express.Router();

router.get("/reviews", async (req: Request, res: Response) => {
  try {
    const reviews = await prisma.review.findMany({
      include: {
        user: true,
        booking: {
          include: {
            schedule: {
              include: {
                studio: {
                  include: {
                    category: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!reviews.length) {
      return res.status(404).json({ error: "No reviews found." });
    }

    res.status(200).json(reviews);
  } catch (error) {
    console.error("Error fetching reviews:", error);
    res.status(500).json({ error: "Error fetching reviews" });
  }
});

router.post("/reviews", async (req: Request, res: Response) => {
  try {
    const { userId, bookingId, rating, comment } = req.body;

    if (!userId || !bookingId) {
      return res
        .status(400)
        .json({ error: "User ID and Booking ID are required." });
    }

    const ratingNumber = Number(rating);
    if (isNaN(ratingNumber) || ratingNumber < 1 || ratingNumber > 5) {
      return res
        .status(400)
        .json({ error: "Rating must be an integer between 1 and 5." });
    }

    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
    });

    if (!booking) {
      return res.status(404).json({ error: "Booking not found" });
    }

    if (!booking.isArchived) {
      return res.status(400).json({
        error:
          "Ulasan hanya dapat diberikan pada booking yang sudah diarsipkan.",
      });
    }

    const existingReview = await prisma.review.findUnique({
      where: {
        userId_bookingId: {
          userId,
          bookingId,
        },
      },
    });

    if (existingReview) {
      return res
        .status(400)
        .json({ error: "Ulasan untuk booking ini sudah ada." });
    }

    const newReview = await createReview({
      userId,
      bookingId,
      rating: ratingNumber,
      comment,
    });

    res.status(201).json(newReview);
  } catch (error) {
    console.error("Error creating review:", error);
    res.status(500).json({ error: "Error creating review" });
  }
});

router.get(
  "/reviews/booking/:bookingId",
  async (req: Request, res: Response) => {
    try {
      const { bookingId } = req.params;
      const reviews = await getReviewsByBookingId(bookingId);
      if (!reviews.length) {
        return res
          .status(404)
          .json({ error: "No reviews found for this booking" });
      }
      res.status(200).json(reviews);
    } catch (error) {
      console.error("Error fetching reviews:", error);
      res.status(500).json({ error: "Error fetching reviews" });
    }
  }
);

export default router;
