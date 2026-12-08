# MediSlot API Testing Guide (Postman)

Import [`postman_collection.json`](./postman_collection.json) into Postman. All endpoints run against `http://localhost:5000` (`{{baseUrl}}`).

## Seeded Accounts
- **Patient:** `patient@medislot.com` / `Patient@123` (`role: "patient"`)
- **Doctor:** `doctor@medislot.com` / `Doctor@123` (`role: "doctor"`)

---

## Endpoints & Sample Payloads

### 1. Health Check
- **Method:** `GET`
- **URL:** `http://localhost:5000/api/v1/health`
- **Expected (`200 OK`):**
```json
{
  "success": true,
  "message": "MediSlot API is healthy"
}
```

---

### 2. Register Patient
- **Method:** `POST`
- **URL:** `http://localhost:5000/api/v1/auth/register`
- **Headers:** `Content-Type: application/json`
- **Body:** (Note: even if `"role": "doctor"` is sent, the server forces `"patient"`.)
```json
{
  "name": "Riya Desai",
  "email": "riya.desai@example.com",
  "password": "Patient@123",
  "phone": "9876501234",
  "role": "doctor"
}
```
- **Expected (`201 Created`):**
```json
{
  "success": true,
  "token": "<jwt_token>",
  "user": {
    "id": "...",
    "name": "Riya Desai",
    "email": "riya.desai@example.com",
    "phone": "9876501234",
    "role": "patient"
  }
}
```
- **Duplicate Email (`409 Conflict`):**
```json
{
  "success": false,
  "message": "Duplicate value for email. Record already exists."
}
```

---

### 3. Login (Patient or Doctor)
- **Method:** `POST`
- **URL:** `http://localhost:5000/api/v1/auth/login`
- **Headers:** `Content-Type: application/json`
- **Body (Patient):**
```json
{
  "email": "patient@medislot.com",
  "password": "Patient@123"
}
```
- **Body (Doctor):**
```json
{
  "email": "doctor@medislot.com",
  "password": "Doctor@123"
}
```
- **Expected (`200 OK`):**
```json
{
  "success": true,
  "token": "<jwt_1h_expiry>",
  "user": {
    "id": "...",
    "name": "Ananya Verma",
    "email": "patient@medislot.com",
    "phone": "9123456789",
    "role": "patient"
  }
}
```
- **Invalid Credentials (`401 Unauthorized`):**
```json
{
  "success": false,
  "message": "Invalid email or password."
}
```

---

### 4. List Doctors (Cached with `node-cache`, 60s TTL)
- **Method:** `GET`
- **URL:** `http://localhost:5000/api/v1/doctors`
- **Response Header:** `X-Cache: MISS` on first call (MongoDB query), `X-Cache: HIT` on subsequent calls within 60 seconds.
- **Expected (`200 OK`):**
```json
{
  "success": true,
  "count": 4,
  "data": [
    {
      "_id": "<doctorId>",
      "name": "Dr. Aarav Sharma",
      "specialization": "Cardiology",
      "consultationFee": 800,
      "isAvailable": true
    }
  ]
}
```

---

### 4b. Get Real-Time Doctor Slots (IST-Aware)
- **Method:** `GET`
- **URL:** `http://localhost:5000/api/v1/doctors/<doctorId>/slots?date=2026-12-15`
- **Expected (`200 OK`):** Returns all 8 slots with `status` (`available` | `booked` | `past` | `unavailable`) and `available` boolean.

---

### 5. Toggle Doctor Availability (Doctor Only, Invalidates Cache)
- **Method:** `PATCH`
- **URL:** `http://localhost:5000/api/v1/doctors/<doctorId>`
- **Headers:**
  - `Authorization: Bearer <doctorToken>`
  - `Content-Type: application/json`
- **Body:** `{}` (toggles `isAvailable`, or pass `{"isAvailable": true}`)
- **Expected (`200 OK`):** Updated doctor object; next `GET /api/v1/doctors` returns `X-Cache: MISS`.
- **Patient Role Calling (`403 Forbidden`):**
```json
{
  "success": false,
  "message": "Forbidden: you do not have permission to access this resource."
}
```

---

### 6. Book Appointment (Patient Only)
- **Method:** `POST`
- **URL:** `http://localhost:5000/api/v1/appointments`
- **Headers:**
  - `Authorization: Bearer <patientToken>`
  - `Content-Type: application/json`
- **Body:** (Allowed slots: `09:00`, `09:30`, `10:00`, `10:30`, `11:00`, `11:30`, `12:00`, `12:30`; `visitType`: `in-person` | `video`)
```json
{
  "doctorId": "<availableDoctorId>",
  "date": "2026-12-15",
  "timeSlot": "10:00",
  "visitType": "video"
}
```
- **Expected (`201 Created`):** Server computes `fee` (80% of `consultationFee` for `video`), generates unique `appointmentNo`, returns immediately while `[REMINDER]` runs asynchronously for 2 seconds in server logs.
```json
{
  "success": true,
  "data": {
    "_id": "<appointmentId>",
    "appointmentNo": "MS1796717349940374",
    "patientId": "...",
    "doctorId": {
      "_id": "...",
      "name": "Dr. Aarav Sharma",
      "specialization": "Cardiology"
    },
    "date": "2026-12-15T00:00:00.000Z",
    "timeSlot": "10:00",
    "visitType": "video",
    "fee": 640,
    "status": "booked"
  }
}
```
- **Double-Booked Slot (`409 Conflict`):**
```json
{
  "success": false,
  "message": "This doctor is already booked for the selected date and time slot."
}
```
- **Invalid Slot / Past Date / Unavailable Doctor (`400 Bad Request`):**
```json
{
  "success": false,
  "message": "Invalid timeSlot. Allowed slots: 09:00, 09:30, 10:00, 10:30, 11:00, 11:30, 12:00, 12:30"
}
```

---

### 7. Get Logged-In Patient Appointments
- **Method:** `GET`
- **URL:** `http://localhost:5000/api/v1/appointments/my`
- **Headers:** `Authorization: Bearer <patientToken>`
- **Expected (`200 OK`):** Array of the logged-in patient's appointments sorted newest first, with `doctorId` populated (`name`, `specialization`).

---

### 8. Get All Clinic Appointments (Doctor Only)
- **Method:** `GET`
- **URL:** `http://localhost:5000/api/v1/appointments`
- **Headers:** `Authorization: Bearer <doctorToken>`
- **Expected (`200 OK`):** All clinic appointments with populated `doctorId` and `patientId`.

---

### 9. Cancel Own Appointment (Owner Only)
- **Method:** `PATCH`
- **URL:** `http://localhost:5000/api/v1/appointments/<appointmentId>/cancel`
- **Headers:** `Authorization: Bearer <patientToken>`
- **Expected (`200 OK`):** Appointment updated to `status: "cancelled"`.
- **Non-Owner (`403 Forbidden`):**
```json
{
  "success": false,
  "message": "Forbidden: you can only cancel your own appointments."
}
```
- **Already Checked-In / Completed / Cancelled (`400 Bad Request`):**
```json
{
  "success": false,
  "message": "Cannot cancel appointment in 'checked-in' status. Only 'booked' appointments can be cancelled."
}
```

---

### 10. Advance Appointment Status (Doctor Only, Forward-Only)
- **Method:** `PATCH`
- **URL:** `http://localhost:5000/api/v1/appointments/<appointmentId>/status`
- **Headers:**
  - `Authorization: Bearer <doctorToken>`
  - `Content-Type: application/json`
- **Body:** (Valid progression: `booked` → `checked-in` → `in-consultation` → `completed`)
```json
{
  "status": "checked-in"
}
```
- **Expected (`200 OK`):** Appointment updated to next status.
- **Skipped or Backward Transition (`400 Bad Request`):**
```json
{
  "success": false,
  "message": "Invalid status transition from 'checked-in' to 'completed'. Next allowed status is 'in-consultation'."
}
```
