# Smart Lab Attendance & Marks Tracker — Backend

REST API built with **Node.js**, **Express**, and **MongoDB (Mongoose)**.

## Setup

1. Install dependencies:
   ```bash
   cd backend
   npm install
   ```

2. Configure environment variables:
   ```bash
   cp .env.example .env
   ```
   Update `MONGO_URI` in `.env` with your MongoDB connection string.

3. Run the server:
   ```bash
   # Production
   npm start

   # Development (auto-reload)
   npm run dev
   ```

4. Run tests:
   ```bash
   npm test
   ```

## Schemas

### `LabSession`
| Field | Type | Constraints |
| --- | --- | --- |
| `date` | `Date` | Required, normalized to UTC midnight (`YYYY-MM-DD`) |
| `batch` | `String` | Required, enum: `Batch 1`, `Batch 2` |
| `topic` | `String` | Optional |
| `facultyName` | `String` | Optional |
| `totalPcs` | `Number` | Integer `1–30`, default `30` |

Unique index on `{ batch, date }`.

### `StudentRecord`
| Field | Type | Constraints |
| --- | --- | --- |
| `session` | `ObjectId` | Ref `LabSession`, required |
| `rollNo` | `String` | Required, trimmed, uppercased |
| `studentName` | `String` | Required, trimmed |
| `batch` | `String` | Required, enum: `Batch 1`, `Batch 2` |
| `date` | `Date` | Required, normalized to UTC midnight |
| `pcNumber` | `Number \| null` | Integer `1–30` or `null` (unassigned) |
| `status` | `String` | Enum: `Present`, `Absent`, `Late` (default `Absent`) |
| `observationMarks` | `Number` | `0–10` (default `0`) |
| `vivaMarks` | `Number` | `0–10` (default `0`) |

Unique indexes:
- `{ batch, date, rollNo }`
- `{ batch, date, pcNumber }` (partial index when `pcNumber` is a number)

## Endpoints

### Health Check
- **`GET /health`** → `{ "status": "ok" }`

### Bulk Initialize / Fetch Students
- **`POST /api/sessions/init`** (idempotent — preserves existing records)
  ```json
  {
    "batch": "Batch 1",
    "date": "2026-12-22",
    "topic": "Binary Search Trees",
    "facultyName": "Dr. Rao",
    "students": [
      {
        "rollNo": "CS101",
        "studentName": "Aarav Sharma",
        "pcNumber": 1,
        "status": "Present",
        "observationMarks": 8,
        "vivaMarks": 9
      }
    ]
  }
  ```
- **`GET /api/sessions?batch=Batch%201&date=2026-12-22`** — fetch session + students (supports optional `status` and `search` filters; omit `batch`/`date` to list recent sessions)
- **`GET /api/students?batch=Batch%201&date=2026-12-22`** — fetch students for a specific batch and date

### Update Attendance, PC Allocation & Marks
- **`PATCH /api/students/:id`**
  ```json
  {
    "status": "Present",
    "pcNumber": 12,
    "observationMarks": 9,
    "vivaMarks": 8
  }
  ```
  Pass `"pcNumber": null` to unassign a PC.
- **`PATCH /api/students/bulk`** — update multiple records in one request (supports PC swaps safely)
  ```json
  {
    "updates": [
      { "id": "<objectId>", "status": "Late", "pcNumber": 5 },
      { "id": "<objectId>", "observationMarks": 7, "vivaMarks": 8 }
    ]
  }
  ```

### Daily Summary Stats
- **`GET /api/summary?date=2026-12-22&batch=Batch%201`** (omit `batch` for combined stats + per-batch breakdown; omit `date` to default to today UTC)
  Returns `totalStudents`, `totalPresent`, `totalAbsent`, `totalLate`, `attendanceRate`, `averageObservationMarks`, `averageVivaMarks`, `averageTotalMarks`, `assignedPcs`, `unassignedPcs`, `unassignedPcCount`, and `studentsWithoutPc`.
