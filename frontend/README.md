# Smart Lab Attendance & Marks Tracker — Frontend

Modern dark-mode dashboard built with **React (Vite)**, **Tailwind CSS**, and **Lucide React**.

## Setup

1. Install dependencies:
   ```bash
   cd frontend
   npm install
   ```

2. (Optional) Configure backend API URL:
   ```bash
   cp .env.example .env
   ```
   Defaults to `http://localhost:5000` if `VITE_API_URL` is not set.

3. Start the dev server:
   ```bash
   npm run dev
   ```

4. Build for production:
   ```bash
   npm run build
   ```

## Features
- **Top Header Bar**: Live API health indicator, Batch selector (`Batch 1` / `Batch 2`), Date picker, and live summary counters (`Present`, `Absent`, `Late`, `Unassigned PCs`).
- **Metrics & Filters**: Roster count, attendance rate, average Observation / Viva / Total marks, status filter pills, and instant search across PC numbers, Roll Nos, and names.
- **Interactive 30-PC Grid (`PC-01` to `PC-30`)**: Responsive 2–6 column dark-mode floor map color-coded by status (`Green` Present, `Red` Absent, `Amber` Late, `Slate` Available), with quick badges for Observation and Viva marks.
- **Quick-Action Modal**: Click any PC card to assign a new student, edit attendance/marks, reassign or move across batches, or unassign the PC — syncing immediately with the backend API.
- **Unassigned Students Bar**: Any student in the batch without a PC is surfaced as a quick-click chip to assign to the next available station.
