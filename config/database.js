const mongoose = require("mongoose");
const logger = require('../utils/core/logger');
const dns = require('dns');

try {
  dns.setServers(['1.1.1.1', '8.8.8.8', '1.0.0.1', '8.8.4.4']);
} catch (e) {
}

const getMongoOptions = () => ({
  maxPoolSize: 15,
  minPoolSize: 2,
  serverSelectionTimeoutMS: 30000,
  socketTimeoutMS: 45000,
  connectTimeoutMS: 30000,
  heartbeatFrequencyMS: 10000,
  retryWrites: true,
  retryReads: true,
  family: 4,
  autoIndex: false,
});

let listenersRegistered = false;
let isReconnecting = false;
let reconnectTimer = null;
let currentDelay = 5000;

function setupConnectionEvents() {
  if (listenersRegistered) return;
  listenersRegistered = true;

  mongoose.connection.on("connected", () => {
    logger.success("DATABASE", "MongoDB connection established");
    currentDelay = 5000;
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    isReconnecting = false;
  });

  mongoose.connection.on("error", (err) => {
    logger.error("DATABASE", "MongoDB Connection Error:", err.message || err);
  });

  mongoose.connection.on("disconnected", () => {
    logger.warn("DATABASE", "MongoDB Disconnected! Scheduling automatic reconnection...");
    scheduleReconnect();
  });

  mongoose.connection.on("reconnected", () => {
    logger.success("DATABASE", "MongoDB reconnected successfully");
    isReconnecting = false;
  });
}

function scheduleReconnect() {
  if (mongoose.connection.readyState === 1 || mongoose.connection.readyState === 2 || isReconnecting) {
    return;
  }

  if (reconnectTimer) clearTimeout(reconnectTimer);

  reconnectTimer = setTimeout(async () => {
    if (mongoose.connection.readyState === 1 || mongoose.connection.readyState === 2) {
      return;
    }

    isReconnecting = true;
    logger.info("DATABASE", `Attempting to reconnect to MongoDB (next retry in ${Math.round(currentDelay / 1000)}s if failed)...`);

    try {
      await mongoose.connect(process.env.MONGODB_URI, getMongoOptions());
      logger.success("DATABASE", "MongoDB Auto-Reconnection successful!");
      isReconnecting = false;
      currentDelay = 5000;
    } catch (err) {
      logger.error("DATABASE", "MongoDB Auto-Reconnection attempt failed:", err.message || err);
      isReconnecting = false;
      currentDelay = Math.min(currentDelay * 1.5, 30000);
      scheduleReconnect();
    }
  }, currentDelay);
}

const connectDB = async (retries = 10, initialDelay = 5000) => {
  const mongoURI = process.env.MONGODB_URI;
  if (!mongoURI) {
    logger.error("DATABASE", "MONGODB_URI is not defined in environment variables!");
    process.exit(1);
  }

  setupConnectionEvents();

  let delay = initialDelay;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      await mongoose.connect(mongoURI, getMongoOptions());
      logger.success("DATABASE", "Connected to MongoDB successfully");
      return;
    } catch (error) {
      logger.error("DATABASE", `MongoDB Connection Attempt ${attempt}/${retries} Failed:`, error.message || error);
      if (attempt === retries) {
        logger.error("DATABASE", "Maximum MongoDB connection retries reached. Exiting...");
        process.exit(1);
      }
      logger.info("DATABASE", `Retrying MongoDB connection in ${delay / 1000} seconds...`);
      await new Promise((resolve) => setTimeout(resolve, delay));
      delay = Math.min(delay * 1.5, 30000);
    }
  }
};

module.exports = connectDB;
