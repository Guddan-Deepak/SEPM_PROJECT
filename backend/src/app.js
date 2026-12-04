import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import userRouter from "./routes/user.routes.js";
import privateGroupRouter from "./routes/privategroup.routes.js";
import notificationRouter from "./routes/notification.routes.js";

const app = express();

const allowedOrigins = [
  process.env.CORS_ORIGIN,
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:3000",
].filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      if (
        allowedOrigins.includes("*") ||
        allowedOrigins.includes(origin) ||
        /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)
      ) {
        return callback(null, true);
      }
      return callback(new Error("Not allowed by CORS"));
    },
    credentials: true,
  })
);
app.use(express.json({ limit: "16kb" }));
app.use(express.urlencoded({ extended: true, limit: "16kb" }));
app.use(cookieParser());

app.get("/", (req, res) => res.send("FrameIT API is live"));
app.use("/api/v1/user", userRouter);
app.use("/api/v1/private-group", privateGroupRouter);
app.use("/api/v1/notifications", notificationRouter);

app.use((err, req, res, next) => {
  console.error(err);
  let statusCode = err.statusCode || 500;
  let message = err.message || "Internal Server Error";

  if (err.name === "MulterError") {
    statusCode = 400;
    message = err.code === "LIMIT_FILE_SIZE" ? "File size exceeds the 20 MB limit" : err.message;
  } else if (err.message === "Unsupported file type") {
    statusCode = 400;
  } else if (err.code === 11000) {
    statusCode = 409;
    message = "Duplicate entry already exists";
  }

  res.status(statusCode).json({ success: false, message });
});

export { app };
