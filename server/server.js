const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const express = require('express');
const cors = require('cors');
const env = require('./config/env');
const connectDB = require('./config/db');
const healthRoutes = require('./routes/healthRoutes');
const authRoutes = require('./routes/authRoutes');
const donationRoutes = require('./routes/donationRoutes');
const organisationRoutes = require('./routes/organisationRoutes');
const volunteerRoutes = require('./routes/volunteerRoutes');
const { notFoundHandler, errorHandler } = require('./middleware/errorMiddleware');

const app = express();

// Allow requests from the React frontend
app.use(
  cors({
    origin: env.clientOrigin,
    credentials: true,
  })
);

// Parse incoming JSON request bodies
app.use(express.json());

// Serve uploaded donation photos statically
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// API routes
app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/donations', donationRoutes);
app.use('/api/organisations', organisationRoutes);
app.use('/api/volunteers', volunteerRoutes);

// 404 and global error handlers
app.use(notFoundHandler);
app.use(errorHandler);

async function startServer() {
  try {
    await connectDB();
    app.listen(env.port, () => {
      console.log(
        `AHARA server running in ${env.nodeEnv} mode on http://localhost:${env.port}`
      );
    });
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}

if (require.main === module) {
  startServer();
}

module.exports = app;
module.exports.startServer = startServer;
