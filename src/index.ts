import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import aboutRoute from "./aboutSection/route";
import registerRoute from "./register/route";
import loginRoute from "./login/route";
import forgotPasswordRoute from "./forgotPassword/route";
import userRoute from "./profile/route";
import studioRoute from "./studio/route";
import studioCategoryRoute from "./studioCategory/route";
import scheduleRoute from "./schedule/route";
import bookingRoute from "./booking/route";
import voucherRoute from "./voucher/route";
import bookingConfirmationRoute from "./bookingConfirmation/route";
import reviewRoute from "./review/route";
import paymentReminderRoute from "./paymentReminder/route";
import passport from "passport";
import session from "express-session";

dotenv.config();

const app = express();
const PORT = process.env.PORT as string;

// Konfigurasi middleware
app.use(express.json());
app.use(cors());

// Konfigurasi express-session
app.use(session({
  secret: process.env.SESSION_SECRET || 'your-session-secret',
  resave: false,
  saveUninitialized: true,
}));

// Inisialisasi Passport dan konfigurasikan sesi
app.use(passport.initialize());
app.use(passport.session());

// Routes
app.use("/", aboutRoute);
app.use("/", registerRoute);
app.use("/", loginRoute);
app.use("/", forgotPasswordRoute);
app.use("/", userRoute);
app.use("/", studioRoute);
app.use("/", studioCategoryRoute);
app.use("/", scheduleRoute);
app.use("/", bookingRoute);
app.use("/", voucherRoute);
app.use("/", bookingConfirmationRoute);
app.use("/", reviewRoute);
app.use("/", paymentReminderRoute);

app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
