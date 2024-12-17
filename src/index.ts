import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import passport from "passport";
import session from "express-session";

import aboutRoute from "./aboutSection/route";
import registerRoute from "./register/route";
import loginRoute from "./login/route";
import profileRoute from "./profile/route";
import forgotPasswordRoute from "./forgotPassword/route";
import studioRoute from "./studio/route";
import studioCategoryRoute from "./studioCategory/route";
import scheduleRoute from "./schedule/route";
import bookingRoute from "./booking/route";
import voucherRoute from "./voucher/route";
import bookingConfirmationRoute from "./bookingConfirmation/route";
import reviewRoute from "./review/route";
import paymentReminderRoute from "./paymentReminder/route";

dotenv.config();

const app = express();
const PORT = process.env.PORT as string;

app.use(express.json());
app.use(cors());

app.use(
  session({
    secret: process.env.SESSION_SECRET || "your-session-secret",
    resave: false,
    saveUninitialized: true,
  })
);

app.use(passport.initialize());
app.use(passport.session());

app.use("/", aboutRoute);
app.use("/", registerRoute);
app.use("/", loginRoute);
app.use("/", profileRoute);
app.use("/", forgotPasswordRoute);
app.use("/", studioRoute);
app.use("/", studioCategoryRoute);
app.use("/", scheduleRoute);
app.use("/", bookingRoute);
app.use("/", voucherRoute);
app.use("/", bookingConfirmationRoute);
app.use("/", reviewRoute);
app.use("/", paymentReminderRoute);

app.listen(PORT, () => {
  console.log(`Photo Studio server is running on http://localhost:${PORT}`);
});
