const logger = require("./logger");
const { sendErrorToWebhook } = require('./webhookErrorLogger');

function initProcessHandlers() {
  process.on("uncaughtException", (err) => {
    logger.error("PROCESS", "Uncaught Exception", err);
    sendErrorToWebhook('uncaughtException', err, 'process.uncaughtException');
  });

  process.on("unhandledRejection", (reason, promise) => {
    logger.error("PROCESS", "Unhandled Rejection", reason);
    sendErrorToWebhook('unhandledRejection', reason, 'process.unhandledRejection');
  });

  process.on("SIGINT", () => {
    logger.info("PROCESS", "Bot shutting down...");
    process.exit(0);
  });

  process.on("SIGTERM", () => {
    logger.info("PROCESS", "Bot terminated...");
    process.exit(0);
  });
}

module.exports = initProcessHandlers;
