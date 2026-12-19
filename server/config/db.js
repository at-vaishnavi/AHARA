const dns = require('dns');
const mongoose = require('mongoose');
const env = require('./env');

// Use public DNS resolvers so Node's c-ares SRV lookup succeeds for mongodb+srv:// on Windows
dns.setServers(['8.8.8.8', '1.1.1.1']);

/**
 * Connects to MongoDB Atlas using MONGO_URI from environment configuration.
 * Ensures connection errors are logged safely without exposing credentials.
 */
async function connectDB() {
  if (!env.mongoUri) {
    throw new Error('MONGO_URI is not configured in the environment.');
  }

  try {
    const conn = await mongoose.connect(env.mongoUri);
    console.log(`MongoDB Atlas connected (${conn.connection.host})`);
    return conn;
  } catch (error) {
    const safeMessage = String(error.message || 'Unknown database error').replace(
      /mongodb(\+srv)?:\/\/[^@]+@/gi,
      'mongodb$1://***:***@'
    );
    throw new Error(`MongoDB connection failed: ${safeMessage}`);
  }
}

module.exports = connectDB;
