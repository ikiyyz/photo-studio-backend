import express from "express";
import dotenv from "dotenv";
import registerRouter from "./routes/register";
import loginRouter from "./routes/login";
import usersRoutes from "./routes/userRoutes";
import studiosRoutes from "./routes/studioRoutes";
import scheduleRoutes from "./routes/scheduleRoutes";
import bookingRoutes from "./routes/bookingRoutes";
import bookingConfirmationRoutes from "./routes/bookingConfirmationRoutes";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

app.use("/", registerRouter);
app.use("/", loginRouter);
app.use("/", usersRoutes);
app.use("/", studiosRoutes);
app.use("/", scheduleRoutes);
app.use("/", bookingRoutes);
app.use("/", bookingConfirmationRoutes);

app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
