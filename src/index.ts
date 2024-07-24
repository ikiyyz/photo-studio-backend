import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import registerRoutes from "./routes/registerRoutes";
import loginRoutes from "./routes/loginRoutes";
import changePasswordRoutes from "./routes/changePasswordRoutes";
import forgotPasswordRoutes from "./routes/forgotPasswordRoutes";
import userRoutes from "./routes/userRoutes";
import studioRoutes from "./routes/studioRoutes";
import studioCategoryRoutes from "./routes/studioCategoryRoutes";
import scheduleRoutes from "./routes/scheduleRoutes";
import bookingRoutes from "./routes/bookingRoutes";
import bookingConfirmationRoutes from "./routes/bookingConfirmationRoutes";
import paymentReminderRoutes from "./routes/paymentReminderRoutes";

dotenv.config();

const app = express();
const PORT = process.env.PORT as string;

app.use(express.json());
app.use(cors());

app.use("/", registerRoutes);
app.use("/", loginRoutes);
app.use("/", changePasswordRoutes);
app.use("/", forgotPasswordRoutes);
app.use("/", userRoutes);
app.use("/", studioRoutes);
app.use("/", studioCategoryRoutes);
app.use("/", scheduleRoutes);
app.use("/", bookingRoutes);
app.use("/", bookingConfirmationRoutes);
app.use("/", paymentReminderRoutes);

app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
