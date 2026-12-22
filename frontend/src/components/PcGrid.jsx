import { TOTAL_PCS, formatPcLabel } from '../api/labApi';
import { getStudentAlertFlags } from '../utils/labUtils';
import PcCard from './PcCard';

export default function PcGrid({
  students,
  totalPcs = TOTAL_PCS,
  statusFilter,
  showFlaggedOnly,
  searchQuery,
  isLoading,
  onSelectPc,
}) {
  const recordByPc = new Map();
  for (const student of students) {
    if (student.pcNumber >= 1 && student.pcNumber <= totalPcs) {
      recordByPc.set(student.pcNumber, student);
    }
  }

  const normalizedQuery = searchQuery.trim().toLowerCase();

  if (isLoading) {
    return (
      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
        {Array.from({ length: totalPcs }, (_, idx) => (
          <div
            key={idx + 1}
            className="liquid-glass h-[168px] animate-pulse rounded-[18px] p-3.5"
          >
            <div className="flex items-center justify-between">
              <div className="h-3.5 w-14 rounded-full bg-white/15" />
              <div className="h-4 w-12 rounded-full bg-white/12" />
            </div>
            <div className="mt-5 h-3 w-16 rounded-full bg-white/12" />
            <div className="mt-2.5 h-4 w-28 rounded-full bg-white/15" />
            <div className="mt-9 flex gap-2">
              <div className="h-4 w-12 rounded-full bg-white/10" />
              <div className="h-4 w-12 rounded-full bg-white/10" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
      {Array.from({ length: totalPcs }, (_, idx) => {
        const pcNumber = idx + 1;
        const record = recordByPc.get(pcNumber) || null;
        const stationStatus = record ? record.status : 'Available';

        const matchesFilter = statusFilter === 'All' || statusFilter === stationStatus;
        const matchesFlagged = !showFlaggedOnly || getStudentAlertFlags(record).isFlagged;
        const matchesSearch =
          !normalizedQuery ||
          formatPcLabel(pcNumber).toLowerCase().includes(normalizedQuery) ||
          String(pcNumber) === normalizedQuery ||
          record?.rollNo?.toLowerCase().includes(normalizedQuery) ||
          record?.studentName?.toLowerCase().includes(normalizedQuery);

        const dimmed = !(matchesFilter && matchesFlagged && matchesSearch);

        return (
          <PcCard
            key={pcNumber}
            pcNumber={pcNumber}
            record={record}
            dimmed={dimmed}
            onClick={onSelectPc}
          />
        );
      })}
    </div>
  );
}
