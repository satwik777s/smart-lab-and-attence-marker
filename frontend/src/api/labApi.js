export const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(
  /\/+$/,
  ''
);

export const BATCH_OPTIONS = ['Batch 1', 'Batch 2'];
export const STATUS_OPTIONS = ['Present', 'Absent', 'Late'];
export const DEFAULT_TOTAL_PCS = 30;
export const TOTAL_PCS = DEFAULT_TOTAL_PCS;
export const MIN_PCS = 1;
export const MAX_PCS = 120;

async function request(path, options = {}) {
  const url = `${API_BASE_URL}${path}`;
  const headers = {
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...options.headers,
  };

  let response;
  try {
    response = await fetch(url, { ...options, headers });
  } catch {
    const error = new Error(
      `Unable to reach API at ${API_BASE_URL}. Ensure the backend server is running.`
    );
    error.isNetworkError = true;
    throw error;
  }

  let data = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    data = await response.json();
  }

  if (!response.ok) {
    const details = Array.isArray(data?.details) ? ` (${data.details.join('; ')})` : '';
    const message = (data?.error || `Request failed with status ${response.status}`) + details;
    const error = new Error(message);
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
}

export async function checkHealth() {
  const data = await request('/health');
  return data?.status === 'ok';
}

export async function loginFaculty({ name, pin }) {
  return request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ name, pin }),
  });
}

export async function fetchStudents(batch, date) {
  const params = new URLSearchParams({ batch, date });
  return request(`/api/students?${params.toString()}`);
}

export async function fetchSummary(date, batch) {
  const params = new URLSearchParams({ date });
  if (batch) {
    params.set('batch', batch);
  }
  return request(`/api/summary?${params.toString()}`);
}

export async function fetchRecentSessions(batch) {
  const params = new URLSearchParams();
  if (batch) {
    params.set('batch', batch);
  }
  const query = params.toString();
  return request(`/api/sessions${query ? `?${query}` : ''}`);
}

export async function initSession({ batch, date, students, topic, facultyName }) {
  const body = { batch, date, students };
  if (topic !== undefined) body.topic = topic;
  if (facultyName !== undefined) body.facultyName = facultyName;
  return request('/api/sessions/init', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export async function updateStudent(id, payload) {
  return request(`/api/students/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function bulkUpdateStudents(updates) {
  return request('/api/students/bulk', {
    method: 'PATCH',
    body: JSON.stringify({ updates }),
  });
}

export async function deleteStudent(id) {
  return request(`/api/students/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function fetchCheckinToken(batch, date, { rotate = false, totalPcs, signal } = {}) {
  const params = new URLSearchParams({ batch, date });
  if (rotate) {
    params.set('rotate', 'true');
  }
  if (Number.isInteger(totalPcs) && totalPcs >= MIN_PCS && totalPcs <= MAX_PCS) {
    params.set('totalPcs', String(totalPcs));
  }
  return request(`/api/attendance/checkin-token?${params.toString()}`, { signal });
}

export async function syncSessionTotalPcs(batch, date, totalPcs) {
  return initSession({ batch, date, totalPcs, students: [] });
}

export async function submitSelfCheckin({ batch, date, token, rollNo, studentName }) {
  return request('/api/attendance/checkin', {
    method: 'POST',
    body: JSON.stringify({ batch, date, token, rollNo, studentName }),
  });
}

export async function markAllPresent(batch, date) {
  return request('/api/attendance/mark-all-present', {
    method: 'POST',
    body: JSON.stringify({ batch, date }),
  });
}

export async function copyPreviousLab(batch, date, { overwrite = false } = {}) {
  return request('/api/attendance/copy-previous', {
    method: 'POST',
    body: JSON.stringify({ batch, date, overwrite }),
  });
}

export async function unassignStudentPc(id) {
  return updateStudent(id, { pcNumber: null, status: 'Absent' });
}

/**
 * Creates or updates a student record assigned to a given PC station.
 * Safely handles editing existing records, reassigning Roll Nos, and moving across batches
 * against the existing backend REST endpoints.
 */
export async function savePcAssignment({ pcNumber, date, existingRecord, formData }) {
  const targetBatch = formData.batch;
  const targetRollNo = formData.rollNo.trim().toUpperCase();
  const targetName = formData.studentName.trim();
  const targetStatus = formData.status;
  const observationMarks = Number(formData.observationMarks);
  const vivaMarks = Number(formData.vivaMarks);

  // Fast path: updating the same student in the same batch
  if (
    existingRecord &&
    existingRecord.batch === targetBatch &&
    existingRecord.rollNo.toUpperCase() === targetRollNo
  ) {
    const res = await updateStudent(existingRecord._id, {
      studentName: targetName,
      status: targetStatus,
      pcNumber,
      observationMarks,
      vivaMarks,
    });
    return { action: 'updated', student: res.student, batch: targetBatch };
  }

  // Otherwise inspect the target batch so we handle existing rollNo & PC conflicts cleanly
  const targetData = await fetchStudents(targetBatch, date);
  const targetStudents = Array.isArray(targetData?.students) ? targetData.students : [];
  const existingTargetRoll = targetStudents.find(
    (s) => s.rollNo.toUpperCase() === targetRollNo
  );
  const occupantInTarget = targetStudents.find((s) => s.pcNumber === pcNumber);

  if (
    occupantInTarget &&
    occupantInTarget._id !== existingRecord?._id &&
    occupantInTarget._id !== existingTargetRoll?._id
  ) {
    throw new Error(
      `PC-${String(pcNumber).padStart(2, '0')} in ${targetBatch} is already assigned to ${occupantInTarget.studentName} (${occupantInTarget.rollNo}).`
    );
  }

  // Release the old record's PC first when reassigning Roll No or switching batches
  let releasedOldRecord = false;
  if (existingRecord && existingRecord.pcNumber === pcNumber) {
    await updateStudent(existingRecord._id, { pcNumber: null });
    releasedOldRecord = true;
  }

  try {
    if (existingTargetRoll) {
      const res = await updateStudent(existingTargetRoll._id, {
        studentName: targetName,
        status: targetStatus,
        pcNumber,
        observationMarks,
        vivaMarks,
      });
      return { action: 'updated', student: res.student, batch: targetBatch };
    }

    const res = await initSession({
      batch: targetBatch,
      date,
      students: [
        {
          rollNo: targetRollNo,
          studentName: targetName,
          pcNumber,
          status: targetStatus,
          observationMarks,
          vivaMarks,
        },
      ],
    });
    const createdStudent = res?.students?.find(
      (s) => s.rollNo.toUpperCase() === targetRollNo
    );
    return { action: 'created', student: createdStudent || null, batch: targetBatch };
  } catch (err) {
    if (releasedOldRecord && existingRecord) {
      try {
        await updateStudent(existingRecord._id, { pcNumber });
      } catch {
        // Ignore rollback errors so the original error surfaces
      }
    }
    throw err;
  }
}

export function formatPcLabel(pcNumber) {
  return `PC-${String(pcNumber).padStart(2, '0')}`;
}

export function getTodayDateKey() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
