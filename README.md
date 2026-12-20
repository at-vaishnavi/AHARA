# AHARA – Every Meal Finds Its Way

**A Community-Powered Food Donation and Redistribution Platform**

---

## About AHARA

AHARA is a MERN-stack food donation and redistribution platform designed to reduce food waste by connecting food donors with recipient organisations that support people in need.

The platform enables donors to share untouched, unserved surplus food, recipient organisations to request and accept available donations, and volunteers to coordinate food collection and delivery.

AHARA aims to make food redistribution simple, accessible and free.

## Objectives

- Reduce food wastage by redistributing surplus food.
- Connect donors with verified recipient organisations.
- Enable volunteers to support food collection and delivery.
- Provide transparent donation tracking.
- Protect sensitive pickup location information.

## Key Features

### Donor
- Register and manage a donor account.
- Create, edit and manage food donations.
- Upload up to five food photographs per donation.
- Provide food quantity, dietary information and collection deadlines.
- Select pickup locations using GPS or manual map selection.
- Track donation and delivery progress.

### Recipient Organisation
- Manage organisation profile and food requirements.
- Discover available food donations.
- View donation locations on an interactive map.
- Accept or reject suitable donations.
- Track assigned volunteers and delivery progress.
- Confirm food receipt and record distribution.

### Volunteer
- View available collection tasks.
- Accept delivery assignments.
- Update pickup and delivery statuses.
- Access relevant collection and delivery information after assignment.

### Additional Features
- JWT-based authentication and role-based access.
- Password hashing using bcrypt.
- Food safety information and donation validation.
- Interactive maps using Leaflet and OpenStreetMap.
- Donation notifications and status updates.
- Pickup-address privacy and controlled access.
- Responsive user interface.

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React.js, Vite, CSS |
| Backend | Node.js, Express.js |
| Database | MongoDB, Mongoose |
| Authentication | JWT, bcrypt |
| Maps | Leaflet, OpenStreetMap |
| File Uploads | Multer, local storage |
| UI Libraries | Framer Motion, Lucide React |
| Development Tools | Git, GitHub, VS Code |

## Application Architecture

```text
AHARA/
├── client/
│   └── React frontend
│       ├── components/
│       ├── pages/
│       ├── context/
│       └── services/
│
├── server/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── tests/
│   └── server.js
│
├── CodeZero_Development_Documentation.md
└── README.md
```

## How It Works

1. Donors register and list untouched surplus food.
2. Recipient organisations discover and accept suitable donations.
3. Volunteers can accept available delivery assignments.
4. Volunteers collect and deliver the food.
5. Recipient organisations confirm receipt and record distribution.
6. Donors can review the completed donation process.

## Getting Started

### Prerequisites

- Node.js and npm
- MongoDB database (local or MongoDB Atlas)
- Git

### Installation

Clone the repository:

```bash
git clone https://github.com/at-vaishnavi/AHARA.git
cd AHARA
```

Install backend dependencies:

```bash
cd server
npm install
```

Configure the backend `.env` file using the required environment variables.

Install frontend dependencies:

```bash
cd ../client
npm install
```

### Run the Application

Start the backend:

```bash
cd server
npm start
```

Start the frontend in another terminal:

```bash
cd client
npm run dev
```

Open the local URL displayed by Vite in your browser.

## Food Safety and Privacy

AHARA is intended for untouched and unserved surplus food. Donors provide relevant food preparation, dietary and collection information.

The platform does not certify food as safe. Users remain responsible for appropriate food handling and inspection.

Exact pickup addresses are protected and shared only with authorised participants involved in the donation and delivery process.

## Testing

The backend includes integration tests covering authentication, food donations, recipient organisation workflows and volunteer delivery workflows.

**Latest verification results:**
- Backend tests: 61/61 passed.
- Frontend ESLint: Passed with 0 errors and 0 warnings.
- Frontend production build: Passed.

The tests cover authentication, donation management, organisation workflows, volunteer assignments, delivery status updates and delivery proof uploads.

## AI-Assisted Development

CodeZero was used during development for selected code analysis, repository review and development assistance. The development documentation records the activities performed and their outcomes.


## Future Enhancements

- Dedicated administrator dashboard for organisation verification.
- In-app communication between relevant participants.
- Persistent cloud-based image storage.
- Further deployment and scalability improvements.

---

*Every meal deserves a purpose. Every donation makes a difference.*
