

// console.log("Hello via Bun!");

//let's create a simple server
import cookieParser from "cookie-parser";
import express, { type Application, type Request, type Response } from "express";
import helmet from "helmet";
import morgan from "morgan";
import dotenv from "dotenv"
import cors from "cors";
import console from "node:console";
import * as dns from "node:dns";
import mongoose from "mongoose";
import { connectDB } from "./config/db"; //import the connectDB function to connect to the database
import userRoutes from "./routes/user";
import LogsRouter from "./routes/activitieslog";
import academicYearRouter from "./routes/academicYear";
import academicClockRouter from "./routes/academicClock";
import classRouter from "./routes/classes";
import courseRouter from "./routes/courses.ts";
import "./models/venue"; // ensure Venue mongoose model is registered
import "./models/lectureSession"; // ensure LectureSession mongoose model is registered
import "./models/attendanceComplaint"; // ensure AttendanceComplaint mongoose model is registered
import venueRouter from "./routes/venues"; // venue registry routes
import "./models/postings"; // ensure postings models are registered
import "./models/clinicalRotation"; // register ClinicalRotation mongoose model
import "./models/logbookEntry"; // ensure LogbookEntry mongoose model is registered
import "./models/proximityCheckin"; // ensure ProximityCheckin mongoose model is registered
import "./models/complianceRule"; // ensure ComplianceRule mongoose model is registered
import "./models/complianceLog"; // ensure ComplianceLog mongoose model is registered
import { serve } from "inngest/express";
import { inngest } from "./inngest";
import {
  generateExam,
  generateTimeTable,
  generateAttendance,
  bulkCreateUsers,
  rotationNotify,
  academicClockPhaseReconciliation,
  processOfflineProximityCheckin,
  processOfflineComplianceCheck,
  scheduledKrystaLatifahSync,
  processPendingCheckins,
  notifyOfflineStatus,
  lectureAttendancePlanner,
  lectureAttendanceTick,
  lectureAttendanceSlaSweeper,
  lectureAttendanceDayClose,
  dmAutoClear,
} from "./inngest/functions";
import timeRouter from "./routes/timetable";
import examRouter from "./routes/exam";
import dashBoardRouter from "./routes/dashboard";
import attendanceRouter from "./routes/attendance";
import notificationRouter from "./routes/notification";
import routerFor500LevelPostings from "./routes/for500LevelPostings";
import rotationSchedulesRouter from './routes/rotationSchedules';
import logbookEntryRouter from "./routes/logbookEntry";
import hospitalDataRouter from "./routes/hospitalData";
import activityEntryRouter from "./routes/activityEntry";
import setupRouter from "./routes/setup";
import mordredAIRouter from "./routes/mordred"; // import the mordredRouter
import clinicalAttendanceRouter from "./routes/clinicalAttendance"; // import clinical attendance routes
import activityNotificationRouter from "./routes/activityNotification"; // import activity notification routes
import proximityCheckinRouter from "./routes/proximityCheckin"; // import proximity checkin routes
import complianceRouter from "./routes/compliance"; // import compliance routes
import classLocationsRouter from "./routes/classLocations"; // PR B — class default locations routes
import gradesRouter from "./routes/grades"; // PR G1 — grading/GPA routes
import "./models/courseGrade"; // ensure CourseGrade mongoose model is registered
import eligibilityRouter from "./routes/eligibility"; // PR G2 — eligibility/result-release-gate routes
import "./models/studentFinance"; // ensure StudentFinance mongoose model is registered
import progressionRouter from "./routes/progression"; // PR G3 — progression/clock-sync routes
import "./models/progressionRecord"; // ensure ProgressionRecord mongoose model is registered
import riskRouter from "./routes/risk"; // PR H — predictive risk + overlap-warning routes
import dmRouter from "./routes/dm"; // PR M2 — DM + moderation routes
import departmentLogbookRouter from "./routes/departmentLogbook"; // PR B3 — per-department logbooks
import "./models/dmMessage"; // ensure DmMessage mongoose model is registered
import "./models/dmCase"; // ensure DmCase mongoose model is registered
import "./models/dmChatSetting"; // ensure DmChatSetting mongoose model is registered
import { createBodyParsers } from "./utils/bodyParser";
import { backfillMissingInns } from "./controllers/user";
import { syncJuthInstitutionConfig } from "./config/juthInstitution";
import { ensureProximityTtlIndexCurrent } from "./utils/migrations"; // PR D-followup — one-time stale TTL index migration

//Add this line to set custom DNS servers for the application, which can help with connectivity issues with MongoDB Atlas
dns.setServers(["8.8.8.8", "8.8.4.4", "1.1.1.1"]);
// The above line sets the DNS servers to Google's public DNS servers (https://developers.google.com/speed/public-dns/) and the Cloudflare's public DNS server (https://1.1.1.1/dns/)

//load variables from the .env file
dotenv.config();

const normalizeOrigin = (value?: string) => {
  if (!value) return null;
  let origin = value.trim();
  if (!origin) return null;
  if (origin.endsWith("/")) {
    origin = origin.slice(0, -1);
  }
  if (!origin.startsWith("http://") && !origin.startsWith("https://")) {
    origin = `https://${origin}`;
  }
  return origin;
};

export const app: Application = express();
const PORT = process.env.PORT || 5000;
const isVercelRuntime =
  process.env.VERCEL === "1" ||
  process.env.VERCEL === "true" ||
  (Boolean(process.env.VERCEL_URL) && process.env.NODE_ENV === "production");
const apiBase = isVercelRuntime ? "" : "/api";
const routePrefixes = isVercelRuntime ? ["/api", ""] : ["/api"];
const DB_TIMEOUT_MS = isVercelRuntime ? 7000 : 10000;
let dbConnectionPromise: Promise<void> | null = null;

const ensureDatabaseConnection = async () => {
  if (mongoose.connection.readyState === 1) {
    return;
  }

  if (!dbConnectionPromise) {
    dbConnectionPromise = Promise.race([
      connectDB()
        .then(() => undefined)
        .catch((error) => {
          dbConnectionPromise = null;
          throw error;
        }),
      new Promise<void>((_, reject) =>
        setTimeout(() => reject(new Error("Database connection timeout (30s)")), 30000)
      ),
    ]);
  }

  await dbConnectionPromise;
};

// Runtime detection logging - safe for serverless
try {
  console.log(`\n🚀 Backend Server Initialization:`);
  console.log(`   Environment: ${isVercelRuntime ? "🟦 VERCEL/SERVERLESS" : "🟩 LOCAL DEVELOPMENT"}`);
  console.log(`   Port: ${PORT}`);
  console.log(`   Node Env: ${process.env.NODE_ENV || "not set"}`);
  console.log(`   API Base: ${apiBase || "(root)"}`);
  console.log(`   Route Prefixes: ${routePrefixes.join(", ") || "(none)"}`);
  console.log(`   Vercel Flag: ${process.env.VERCEL || "not set"}`);
  console.log(`   Vercel URL: ${process.env.VERCEL_URL || "not set"}`);
  console.log(`   MONGODB_URI: ${process.env.MONGODB_URI ? "✅ SET" : "❌ NOT SET"}`);
  console.log(`   JWT_SECRET: ${process.env.JWT_SECRET ? "✅ SET" : "❌ NOT SET"}`);
  console.log(`   CLIENT_URL: ${process.env.CLIENT_URL || "not set"}\n`);
} catch (err) {
  // Silently fail if logging fails in serverless
}

//next we add security middleware/headers + make sure to listen for changes on our *root file*
const { json, urlencoded } = createBodyParsers();
app.use(helmet()); // Security middleware to set various security headers for app security
app.use(json); // Middleware to parse JSON bodies
app.use(urlencoded); // Middleware to parse URL-encoded bodies
app.use(cookieParser()); // Middleware to parse cookies

//log http requests to console
// NODE_ENV missing in the .env file, but it is set to "development" by default when running with nodemon, so the morgan middleware will be used for logging HTTP requests in development mode. If you want to explicitly set the NODE_ENV to "development" in the .env file, then add the NODE_ENV=development to the .env file as follows: NODE_ENV=development
if (process.env.NODE_ENV === "development") {
  app.use(morgan("dev")); // HTTP request logger middleware
}

//cross-origin resource sharing (CORS) to allow requests from different applications
const configuredOrigins = [
  normalizeOrigin(process.env.CLIENT_URL),
  normalizeOrigin(process.env.LOCAL_CLIENT_URL),
  normalizeOrigin(process.env.FRONTEND_URL),
  normalizeOrigin(process.env.VERCEL_URL),
  "http://localhost:5173",
  "https://localhost:5173",
  "http://127.0.0.1:5173",
  "https://127.0.0.1:5173",
].filter((origin): origin is string => origin !== null && origin !== "");

const isAllowedOrigin = (origin?: string) => {
  if (!origin) {
    return true;
  }
  const normalizedOrigin = normalizeOrigin(origin);
  if (!normalizedOrigin) {
    return true;
  }
  if (configuredOrigins.includes(normalizedOrigin)) {
    return true;
  }
  try {
    const hostname = new URL(normalizedOrigin).hostname;
    return hostname === "localhost" || hostname === "127.0.0.1" || hostname.endsWith(".vercel.app") || hostname.endsWith(".fly.dev");
  } catch {
    return false;
  }
};

app.use(
  cors({
    origin: (origin, callback) => {
      callback(null, isAllowedOrigin(origin));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With"],
  })
);

//Health cheack route to check if the server is running
app.get("/", (req: Request, res: Response) => {
  res.status(200).json({
    status: "ok",
    message: "Server is healthy!",
    // Deploy stamp: Render injects RENDER_GIT_COMMIT on every deploy.
    // GET / should show the latest merged main commit (materials fixes).
    commit: process.env.RENDER_GIT_COMMIT ?? "unknown",
    env: process.env.NODE_ENV ?? "unset",
  });
});

// Request timeout middleware - Vercel has 30 second timeout, set client timeout to 25 seconds
app.use((req: Request, res: Response, next: Function) => {
  const timeout = isVercelRuntime ? 25000 : 30000; // 25s on Vercel, 30s locally
  const timeoutId = setTimeout(() => {
    if (!res.headersSent) {
      console.warn(`[TIMEOUT] Request ${req.method} ${req.path} exceeded ${timeout}ms`);
      res.status(503).json({
        status: "Error",
        message: "Request timeout - server took too long to respond",
      });
    }
  }, timeout);

  res.on("finish", () => clearTimeout(timeoutId));
  res.on("close", () => clearTimeout(timeoutId));

  next();
});

app.use((req: Request, res: Response, next: Function) => {
  const requestPath = req.path || "/";
  const isSetupStatusRequest = requestPath === "/setup/status" || requestPath === "/api/setup/status" || requestPath.endsWith("/setup/status");

  if (!isSetupStatusRequest) {
    next();
    return;
  }

  const label = `${req.method} ${req.originalUrl}`;
  const startTime = Date.now();
  console.info(`[ROUTE] enter ${label}`);

  const finishLogger = () => {
    const elapsed = Date.now() - startTime;
    console.info(`[ROUTE] exit  ${label} status=${res.statusCode} duration=${elapsed}ms`);
  };

  const closeLogger = () => {
    const elapsed = Date.now() - startTime;
    console.warn(`[ROUTE] close ${label} status=${res.statusCode} duration=${elapsed}ms`);
  };

  res.once("finish", finishLogger);
  res.once("close", closeLogger);

  next();
});

app.use(async (req: Request, res: Response, next: Function) => {
  const requestPath = req.path || "/";
  const isSetupStatusRequest = requestPath === "/setup/status" || requestPath === "/api/setup/status" || requestPath.endsWith("/setup/status");

  if (req.method === "OPTIONS" || requestPath === "/" || requestPath === "/_routes" || requestPath === "/healthz" || isSetupStatusRequest) {
    next();
    return;
  }

  console.log(`[DB] Ensuring connection for ${req.method} ${req.path}`);
  try {
    await Promise.race([
      ensureDatabaseConnection(),
      new Promise<void>((_, reject) => {
        setTimeout(() => reject(new Error(`Database connection timeout (${DB_TIMEOUT_MS}ms)`)), DB_TIMEOUT_MS);
      }),
    ]);
    console.log(`[DB] Connection ready, proceeding to route handler`);
    next();
  } catch (error) {
    console.error(`[DB] Connection failed for ${req.path}:`, (error as Error).message);
    if (!res.headersSent) {
      res.status(503).json({
        status: "Error!",
        message: "Database connection unavailable",
        error: (error as Error).message,
      });
    }
  }
});

//Import routes here
const mountRoutes = (prefix: string) => {
  app.use(`${prefix}/users`, userRoutes);
  app.use(`${prefix}/activities`, LogsRouter);
  app.use(`${prefix}/academic-years`, academicYearRouter);
  app.use(`${prefix}/academic-clocks`, academicClockRouter);
  app.use(`${prefix}/classes`, classRouter);
  app.use(`${prefix}/courses`, courseRouter);
  app.use(`${prefix}/venues`, venueRouter);
  app.use(`${prefix}/timetables`, timeRouter);
  app.use(`${prefix}/exams`, examRouter);
  app.use(`${prefix}/dashboard`, dashBoardRouter);
  app.use(`${prefix}/attendance`, attendanceRouter);
  app.use(`${prefix}/clinical-attendance`, clinicalAttendanceRouter);
  app.use(`${prefix}/notifications`, notificationRouter);
  app.use(`${prefix}/activity-notifications`, activityNotificationRouter);
  app.use(`${prefix}/setup`, setupRouter);
  app.use(`${prefix}/og-ped-rotations`, routerFor500LevelPostings);
  app.use(`${prefix}/rotation-schedules`, rotationSchedulesRouter);
  app.use(`${prefix}/logbook-entries`, logbookEntryRouter);
  app.use(`${prefix}/hospital-data`, hospitalDataRouter);
  app.use(`${prefix}/activity-entries`, activityEntryRouter);
  app.use(`${prefix}/inngest`, serve({
    client: inngest,
    functions: [
      generateTimeTable,
      generateExam,
      generateAttendance,
      bulkCreateUsers,
      rotationNotify,
      academicClockPhaseReconciliation,
      processOfflineProximityCheckin,
      processOfflineComplianceCheck,
      scheduledKrystaLatifahSync,
      processPendingCheckins,
      notifyOfflineStatus,
      lectureAttendancePlanner,
      lectureAttendanceTick,
      lectureAttendanceSlaSweeper,
      lectureAttendanceDayClose,
      dmAutoClear,
    ]
  }));
  app.use(`${prefix}/mordred`, mordredAIRouter);
  app.use(`${prefix}/proximity`, proximityCheckinRouter);
  app.use(`${prefix}/compliance`, complianceRouter);
  app.use(`${prefix}/class-locations`, classLocationsRouter);
  app.use(`${prefix}/grades`, gradesRouter); // PR G1 — grading/GPA routes
  app.use(`${prefix}/eligibility`, eligibilityRouter); // PR G2 — eligibility/result-release-gate routes
  app.use(`${prefix}/progression`, progressionRouter); // PR G3 — progression/clock-sync routes
  app.use(`${prefix}/risk`, riskRouter); // PR H — predictive risk + overlap-warning routes
  app.use(`${prefix}/dm`, dmRouter); // PR M2 — DM + moderation routes
    app.use(`${prefix}/department-logbooks`, departmentLogbookRouter); // PR B3 — per-department logbooks
};

for (const prefix of routePrefixes) {
  mountRoutes(prefix);
}

// Debug: list all registered routes (useful in serverless where /api prefix may be stripped)
app.get(`${apiBase}/_routes`, (req: Request, res: Response) => {
  try {
    const stack = (app as any)._router?.stack || [];
    const routes: Array<{ path: string; methods: string[] }> = [];
    for (const layer of stack) {
      if (layer.route && layer.route.path) {
        const methods = Object.keys(layer.route.methods || {}).map((m) => m.toUpperCase());
        routes.push({ path: `${apiBase}${layer.route.path}`, methods });
      } else if (layer.name === 'router' && layer.handle && layer.handle.stack) {
        for (const nested of layer.handle.stack) {
          if (nested.route && nested.route.path) {
            const methods = Object.keys(nested.route.methods || {}).map((m) => m.toUpperCase());
            routes.push({ path: `${apiBase}${nested.route.path}`, methods });
          }
        }
      }
    }
    res.json({ routes });
  } catch (err) {
    res.status(500).json({ error: 'Failed to enumerate routes', detail: String(err) });
  }
});


//Global error handling middleware
app.use((err: Error, req: Request, res: Response, next: Function) => {
  console.error(err.stack);
  res.status(500).json({ status: "Error!", message: err.message })
});
//or write normally without the next function if you don't need it
// app.use(
//   (err: Error, req: Request, res: Response) => {
//   console.error(err.stack); res.status(500).json({ status: "Error!", message: err.message })
// });

// Start the server and listen on the specified port
if (!isVercelRuntime) {
  connectDB().then(async () => {
    await backfillMissingInns();
    await ensureProximityTtlIndexCurrent(); // PR D-followup — drops stale pre-PR-C TTL index if present
    await syncJuthInstitutionConfig().catch((err: unknown) =>
      console.warn("JUTH config sync skipped:", err),
    );
    app.listen(PORT, () => {
      console.log(`Server is running on http://localhost:${PORT}`);
    });

      // Start scheduled notifications worker (runs every minute) only when not using Inngest scheduling
//     const useInngest = process.env.USE_INNGEST_SCHEDULING === "1" || process.env.USE_INNGEST_SCHEDULING === "true";
//     if (!useInngest) {
//       try {
//         const { processDueScheduledNotifications, updateRotationStatuses } = await import('./workers/scheduledNotificationsWorker');
//         // run immediately and then every 60s
//         processDueScheduledNotifications().catch((e: any) => console.error('scheduled worker error', e));
//         // update rotation statuses on the same cadence
//         updateRotationStatuses().catch((e: any) => console.error('rotation schedule status update error', e));
//         setInterval(() => {
//           processDueScheduledNotifications().catch((e: any) => console.error('scheduled worker error', e));
//           updateRotationStatuses().catch((e: any) => console.error('rotation schedule status update error', e));
//         }, 60 * 1000);
//       } catch (err) {
//         console.warn('Scheduled notifications worker not started', err.message);
//       }
//     } else {
//       console.log('Using Inngest delayed scheduling for rotation notifications; DB worker disabled.');
//     }

//     // initialize optional WebSocket server
//     try {
//       const { initWebSocket } = require('./utils/ws');
//       initWebSocket(server as any);
//     } catch (err) {
//       // not critical if ws package is not installed
//       console.warn('WebSocket init failed or not available', err.message);
//     }

  }).catch((error) => {
      console.error("Failed to connect to the database:", error);
  });
} else {
  connectDB().then(async () => {
      await backfillMissingInns();
      await ensureProximityTtlIndexCurrent(); // PR D-followup — drops stale pre-PR-C TTL index if present
      await syncJuthInstitutionConfig().catch((err: unknown) =>
        console.warn("JUTH config sync skipped:", err),
      );
  }).catch((error) => {
      console.error("Failed to connect to the database on Vercel startup:", error);
  });
}

export default app;
//you can use any of these scripts to run the server with nodemon or bun
  // "scripts": {
  //   "dev": "nodemon --exec bun run index.ts",
  //     "start": "bun --watch index.ts"
  // },