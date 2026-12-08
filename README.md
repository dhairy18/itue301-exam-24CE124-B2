# MediSlot Clinic Appointment Booking System

**ITUE301: Advanced Web Development Frameworks · Set B**  
Full-stack clinic appointment scheduling platform built with **React (Vite)**, **Express.js**, **MongoDB (Mongoose)**, **JWT**, **bcrypt**, **node-cache**, and **Node.js EventEmitter**.

---

## Project Structure

```text
AWF-Final/
├── backend/
│   ├── config/db.js
│   ├── controllers/
│   ├── events/appointmentEvents.js
│   ├── listeners/reminderListener.js
│   ├── middleware/
│   │   ├── authGuard.js
│   │   ├── authorize.js
│   │   ├── errorHandler.js
│   │   ├── notFound.js
│   │   ├── requestLogger.js
│   │   └── validateAppointment.js
│   ├── models/
│   │   ├── Appointment.js
│   │   ├── Doctor.js
│   │   └── User.js
│   ├── routes/
│   ├── utils/
│   │   ├── cache.js
│   │   └── constants.js
│   ├── .env.example
│   ├── package.json
│   ├── seed.js
│   └── server.js
├── frontend/
│   ├── src/
│   │   ├── api/client.js
│   │   ├── components/
│   │   │   ├── AppointmentCard.jsx
│   │   │   ├── NavBar.jsx
│   │   │   └── ProtectedRoute.jsx
│   │   ├── context/AuthContext.jsx
│   │   ├── pages/
│   │   │   ├── BookAppointmentPage.jsx
│   │   │   ├── DoctorPanel.jsx
│   │   │   ├── LoginPage.jsx
│   │   │   └── MyAppointmentsPage.jsx
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example
│   └── package.json
├── .env.example
├── postman_collection.json
├── TESTING.md
└── README.md
```

---

## Setup & Run Instructions

### 1. MongoDB Setup
1. Ensure MongoDB is installed and running locally on `mongodb://localhost:27017`.
2. Configure `backend/.env` (use `backend/.env.example` as reference):
   ```env
   PORT=5000
   MONGO_URI=mongodb://localhost:27017/medislot
   JWT_SECRET=your_jwt_secret_here
   ```
3. Seed initial doctors (4 doctors, including 1 unavailable) and demo accounts (`patient@medislot.com` / `Patient@123`, `doctor@medislot.com` / `Doctor@123`):
   ```bash
   cd backend
   npm install
   node seed.js
   ```

### 2. Run Backend
Start with either `node server.js` or `npm start`:
```bash
cd backend
npm start
```
The API listens on `http://localhost:5000`.

### 3. Run Frontend
Configure `frontend/.env` (`VITE_API_URL=http://localhost:5000`, see `frontend/.env.example`):
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`.

---

## Task 2: Lazy Loading Bundle Size Comparison

Measured with `npm run build` (Vite v5.4.21) before and after splitting `DoctorPanel` with `React.lazy` + `Suspense`:

| Build Variant | Main JS Bundle (`index-*.js`) | Gzip Size | Lazy `DoctorPanel` Chunk |
| --- | --- | --- | --- |
| Before Lazy Loading (Eager Import) | `181.47 kB` | `58.37 kB` | None (bundled in main) |
| After Lazy Loading (`React.lazy`) | `179.22 kB` | `58.06 kB` | `DoctorPanel-OJ_c9F4_.js` (`3.57 kB`, gzip `1.41 kB`) |

---

## Task 3: Richardson Maturity Model Level

This API reaches **Level 2** of the Richardson Maturity Model because it exposes distinct resource URIs (`/api/v1/doctors`, `/api/v1/appointments`, `/api/v1/appointments/:id/cancel`), uses standard HTTP verbs (`GET`, `POST`, `PATCH`) with proper semantics, and returns accurate HTTP status codes (`200`, `201`, `400`, `401`, `403`, `404`, `409`, `500`). It does not implement Level 3 HATEOAS hypermedia control links inside response payloads.

---

## Task 5(b): `GET /api/v1/doctors` Cache Response-Time Evidence

Measured across 3 cache `MISS` calls (after cache invalidation via `PATCH /api/v1/doctors/:id`) and 3 cache `HIT` calls (`node-cache`, 60s TTL):

| Request # | `X-Cache: MISS` (ms) | `X-Cache: HIT` (ms) |
| --- | --- | --- |
| 1 | 18.02 | 2.96 |
| 2 | 8.06 | 2.99 |
| 3 | 12.10 | 4.89 |
| **Average** | **12.73 ms** | **3.61 ms** |

**Interpretation:** Cache hits are ~3.5x faster on average (`3.61 ms` vs `12.73 ms`) because `node-cache` serves the doctor list directly from process RAM instead of paying MongoDB query parsing, disk/index lookup, and BSON deserialization overhead on every request.

---

## Task 5(d): Multi-Instance Scaling Analysis

Running 3 backend instances behind a load balancer breaks our current design because each instance has isolated process memory—so `node-cache` copies go stale on 2 instances after a `PATCH` invalidates only one instance, and an in-process `EventEmitter` loses pending reminder jobs if that single container restarts. Furthermore, the read-then-write slot-clash check suffers a race condition when two patients hit different instances simultaneously before either write commits. To stay stateless across instances, replace `node-cache` with a shared **Redis** cache, replace the local `EventEmitter` with a durable message queue (**BullMQ/Redis** or **RabbitMQ**), and enforce slot uniqueness atomically in MongoDB using a **partial unique index** on `{ doctorId: 1, date: 1, timeSlot: 1 }` (`partialFilterExpression: { status: { $ne: 'cancelled' } }`).
