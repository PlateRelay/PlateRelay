import "reflect-metadata";
import { randomUUID } from "node:crypto";
import { mkdir } from "node:fs/promises";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import cookieParser from "cookie-parser";
import { type NextFunction, raw, type Request, type Response } from "express";
import { AppModule } from "./app.module.js";
import { APP_CONFIG, type AppConfig, ConfigError, loadConfig } from "./config/config.js";

const MAX_DAEMON_UPLOAD = "20mb";

export function configureApp(app: NestExpressApplication) {
  app.disable("x-powered-by");
  app.set("trust proxy", app.get<AppConfig>(APP_CONFIG).trustedProxies);
  /* Every response carries the id its log lines and error document are filed under. */
  app.use((req: Request & { requestId?: string }, res: Response, next: NextFunction) => {
    req.requestId = randomUUID();
    res.setHeader("X-Request-Id", req.requestId);
    next();
  });
  app.use(cookieParser());
  /* Daemons upload pictures as the raw request body. */
  app.use("/daemon/v1", raw({ type: ["image/*", "application/octet-stream"], limit: MAX_DAEMON_UPLOAD }));
  return app;
}

async function bootstrap() {
  const config = loadConfig();
  await mkdir(config.dataDir, { recursive: true });
  const app = await NestFactory.create<NestExpressApplication>(AppModule.forRoot(config));
  configureApp(app);
  app.enableShutdownHooks();
  await app.listen(config.port);
}

if (require.main === module)
  bootstrap().catch((e: unknown) => {
    console.error(e instanceof ConfigError ? e.message : e);
    /* 2: starting again will not help until someone corrects the settings. */
    process.exit(e instanceof ConfigError ? 2 : 1);
  });
