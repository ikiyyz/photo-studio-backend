import express from "express";
import dotenv from "dotenv";
import registerRouter from "./routes/register";
import loginRouter from "./routes/login";
import usersRouter from "./routes/users";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

app.use("/", registerRouter);
app.use("/", loginRouter);
app.use("/", usersRouter);

app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
