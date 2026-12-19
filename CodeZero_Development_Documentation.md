# AHARA — CodeZero Development Documentation

**Project:** AHARA (*Every Meal Finds Its Way.*)  
**Repository Root:** `E:\AHARA`  

---

## Activity 1: Review of Express Backend and MongoDB Atlas Integration

- **Tool used:** CodeZero AI IDE (Frigga Labs)
- **Objective:** Understand the backend structure, Express server setup, environment variable handling, MongoDB Atlas connection, health-check API, and error-handling middleware.

### Work Performed

CodeZero analyzed the following existing backend files without modifying any project files:

- `server/server.js`
- `server/config/env.js`
- `server/config/db.js`
- `server/routes/healthRoutes.js`
- `server/middleware/errorMiddleware.js`

It explained the purpose of each module in beginner-friendly language and reviewed the implementation for correctness, security, and future maintainability.

### Key Findings

- The Express server connects to MongoDB Atlas before starting to listen for incoming HTTP requests.
- Environment variables are centrally managed in `server/config/env.js`.
- MongoDB connection credentials are stored in the local `server/.env` file, which is excluded from Git by the root `.gitignore`.
- The health-check API (`GET /api/health`) reports the live MongoDB connection status using Mongoose's `readyState`.
- Error-handling middleware handles unmatched routes (`404`) and application errors in a consistent JSON format.

### Improvements Identified (Not Yet Implemented)

The following suggestions were identified during the review for future development phases and have **not** been implemented yet:

- Make `dotenv` file loading independent of the terminal's working directory (e.g., resolving `.env` relative to `__dirname`).
- Review the custom DNS configuration (`dns.setServers`) before cloud or container deployment.
- Return an appropriate unhealthy HTTP status (such as `503`) if MongoDB disconnects after startup.
- Add graceful shutdown handling (`SIGINT`/`SIGTERM`) and production security improvements (such as security headers, rate limiting, and stricter production error sanitization).

### Independent Verification

The developer verified that the backend starts successfully, connects to MongoDB Atlas, and returns HTTP `200` from `GET /api/health` with database status `connected`.

### Outcome

Improved understanding of the MERN backend structure and identified concrete improvements for future development.

---

## Activity 2: Repository Architecture Analysis Using CodeZero

- **Tool used:** CodeZero AI IDE (Frigga Labs)
- **Objective:** Explore and analyse the overall AHARA MERN repository architecture, end-to-end request flow, implemented features, and remaining functional gaps.

### Work Performed

CodeZero performed repository analysis only across the existing `E:\AHARA` project without modifying any source files:

- Examined the frontend React structure (`client/`), backend Express/Node.js architecture (`server/`), MongoDB Atlas integration, Mongoose models (`User`, `Donation`), JWT authentication, API routes, and implemented features.
- Provided a beginner-friendly explanation of the full-stack request flow: from React pages through Axios (`client/src/services/api.js`), Express routes, authentication and role-based middleware, controllers, and Mongoose models to MongoDB Atlas.

### Key Findings

- **Implemented Workflows:** Donor registration/login, surplus food donation creation, editing, cancellation, and donor dashboard management; verified organisation profile management, atomic donation acceptance/rejection, and React Leaflet + OpenStreetMap location discovery.
- **Privacy & Safety Protections:** Private donor pickup addresses (`fullAddress`) are omitted from public/unclaimed listings and revealed only to authorised parties after acceptance; food-safety validation enforces untouched-food confirmation, preparation/storage/allergen details, safe collection deadlines, and exclusion of expired donations.
- **Remaining Limitation Identified:** Volunteer assignment and delivery tracking functionality remain incomplete and are pending future development.

### Outcome

Improved understanding of the complete AHARA MERN architecture, clearly distinguishing completed donor/organisation features from pending volunteer functionality. CodeZero did not modify any source files during this activity.
