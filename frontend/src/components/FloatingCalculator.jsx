import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Award, Calculator, Delete, GripHorizontal, RotateCcw, X } from 'lucide-react';

const KEY_BUTTONS = [
  { label: 'AC', value: 'AC', type: 'action' },
  { label: '⌫', value: 'BACK', type: 'action' },
  { label: '%', value: '%', type: 'op' },
  { label: '÷', value: '/', type: 'op' },
  { label: '7', value: '7', type: 'num' },
  { label: '8', value: '8', type: 'num' },
  { label: '9', value: '9', type: 'num' },
  { label: '×', value: '*', type: 'op' },
  { label: '4', value: '4', type: 'num' },
  { label: '5', value: '5', type: 'num' },
  { label: '6', value: '6', type: 'num' },
  { label: '−', value: '-', type: 'op' },
  { label: '1', value: '1', type: 'num' },
  { label: '2', value: '2', type: 'num' },
  { label: '3', value: '3', type: 'num' },
  { label: '+', value: '+', type: 'op' },
  { label: '0', value: '0', type: 'num', span: 2 },
  { label: '.', value: '.', type: 'num' },
  { label: '=', value: '=', type: 'eq' },
];

function evaluateExpression(rawExpr) {
  const cleaned = String(rawExpr || '').replace(/\s+/g, '');
  if (!cleaned) return { ok: true, value: 0 };

  const tokens = [];
  let i = 0;

  while (i < cleaned.length) {
    const ch = cleaned[i];
    const prev = tokens[tokens.length - 1];
    const isUnaryMinus =
      ch === '-' && (tokens.length === 0 || (typeof prev === 'string' && prev !== '%'));

    if (isUnaryMinus || (ch >= '0' && ch <= '9') || ch === '.') {
      let numStr = ch;
      i += 1;
      let dotCount = ch === '.' ? 1 : 0;
      while (
        i < cleaned.length &&
        ((cleaned[i] >= '0' && cleaned[i] <= '9') || cleaned[i] === '.')
      ) {
        if (cleaned[i] === '.') {
          dotCount += 1;
          if (dotCount > 1) return { ok: false, error: 'Invalid number' };
        }
        numStr += cleaned[i];
        i += 1;
      }
      if (numStr === '-' || numStr === '.' || numStr === '-.') {
        return { ok: false, error: 'Invalid expression' };
      }
      tokens.push(Number(numStr));
    } else if ('+-*/%'.includes(ch)) {
      tokens.push(ch);
      i += 1;
    } else {
      return { ok: false, error: 'Invalid token' };
    }
  }

  const normalized = [];
  for (let t = 0; t < tokens.length; t += 1) {
    const token = tokens[t];
    if (token === '%') {
      const last = normalized[normalized.length - 1];
      if (typeof last !== 'number') {
        return { ok: false, error: 'Invalid % usage' };
      }
      normalized[normalized.length - 1] = last / 100;
    } else {
      normalized.push(token);
    }
  }

  if (normalized.length === 0 || typeof normalized[0] !== 'number') {
    return { ok: false, error: 'Invalid expression' };
  }
  if (typeof normalized[normalized.length - 1] !== 'number') {
    return { ok: false, error: 'Incomplete expression' };
  }

  const addSubTokens = [normalized[0]];
  for (let t = 1; t < normalized.length; t += 2) {
    const op = normalized[t];
    const rhs = normalized[t + 1];
    if (typeof op !== 'string' || typeof rhs !== 'number') {
      return { ok: false, error: 'Invalid expression' };
    }
    if (op === '*' || op === '/') {
      const lhs = addSubTokens.pop();
      if (op === '/' && rhs === 0) {
        return { ok: false, error: 'Cannot divide by 0' };
      }
      addSubTokens.push(op === '*' ? lhs * rhs : lhs / rhs);
    } else {
      addSubTokens.push(op, rhs);
    }
  }

  let result = addSubTokens[0];
  for (let t = 1; t < addSubTokens.length; t += 2) {
    const op = addSubTokens[t];
    const rhs = addSubTokens[t + 1];
    result = op === '+' ? result + rhs : result - rhs;
  }

  if (!Number.isFinite(result)) {
    return { ok: false, error: 'Math error' };
  }

  return { ok: true, value: Math.round(result * 1e10) / 1e10 };
}

function formatDisplayExpression(expr) {
  return String(expr || '')
    .replace(/\*/g, '×')
    .replace(/\//g, '÷')
    .replace(/-/g, '−');
}

function computeGradeInfo(percentage) {
  if (percentage >= 90) return { grade: 'O', status: 'Pass', tone: 'emerald' };
  if (percentage >= 80) return { grade: 'A+', status: 'Pass', tone: 'emerald' };
  if (percentage >= 70) return { grade: 'A', status: 'Pass', tone: 'cyan' };
  if (percentage >= 60) return { grade: 'B', status: 'Pass', tone: 'sky' };
  if (percentage >= 50) return { grade: 'C', status: 'Pass', tone: 'amber' };
  return { grade: 'Fail', status: 'Needs Attention', tone: 'rose' };
}

const GRADE_STYLES = {
  emerald: {
    badge: 'border-emerald-200/45 bg-emerald-400/22 text-emerald-100',
    bar: 'from-emerald-400 to-teal-300',
    gradeText: 'text-emerald-200',
  },
  cyan: {
    badge: 'border-cyan-200/45 bg-cyan-400/22 text-cyan-100',
    bar: 'from-cyan-400 to-emerald-300',
    gradeText: 'text-cyan-200',
  },
  sky: {
    badge: 'border-sky-200/45 bg-sky-400/22 text-sky-100',
    bar: 'from-sky-400 to-cyan-300',
    gradeText: 'text-sky-200',
  },
  amber: {
    badge: 'border-amber-200/45 bg-amber-400/22 text-amber-100',
    bar: 'from-amber-400 to-yellow-300',
    gradeText: 'text-amber-200',
  },
  rose: {
    badge: 'border-rose-200/45 bg-rose-500/25 text-rose-100',
    bar: 'from-rose-400 to-orange-300',
    gradeText: 'text-rose-200',
  },
};

export default function FloatingCalculator({ isOpen, onClose, suspendEscape = false }) {
  const [activeTab, setActiveTab] = useState('quick');

  const [expression, setExpression] = useState('');
  const [calcResult, setCalcResult] = useState('0');
  const [calcError, setCalcError] = useState('');
  const [justEvaluated, setJustEvaluated] = useState(false);

  const [marks, setMarks] = useState({
    observation: '8',
    observationMax: '10',
    viva: '8',
    vivaMax: '10',
    record: '9',
    recordMax: '10',
  });

  const [position, setPosition] = useState(null);
  const dragRef = useRef({ active: false, startX: 0, startY: 0, origLeft: 0, origTop: 0 });
  const panelRef = useRef(null);

  const handleCalcInput = useCallback(
    (value) => {
      setCalcError('');

      if (value === 'AC') {
        setExpression('');
        setCalcResult('0');
        setJustEvaluated(false);
        return;
      }

      if (value === 'BACK') {
        if (justEvaluated) {
          setExpression('');
          setCalcResult('0');
          setJustEvaluated(false);
          return;
        }
        setExpression((prev) => prev.slice(0, -1));
        return;
      }

      if (value === '=') {
        if (!expression) return;
        const evalRes = evaluateExpression(expression);
        if (!evalRes.ok) {
          setCalcError(evalRes.error);
          return;
        }
        setCalcResult(String(evalRes.value));
        setJustEvaluated(true);
        return;
      }

      const isOperator = '+-*/'.includes(value);

      if (justEvaluated) {
        if (isOperator) {
          setExpression(`${calcResult}${value}`);
        } else if (value === '%') {
          setExpression(`${calcResult}%`);
        } else {
          setExpression(value === '.' ? '0.' : value);
        }
        setJustEvaluated(false);
        return;
      }

      setExpression((prev) => {
        if (isOperator) {
          if (!prev) return value === '-' ? '-' : '';
          const last = prev[prev.length - 1];
          if ('+-*/'.includes(last)) return `${prev.slice(0, -1)}${value}`;
          return `${prev}${value}`;
        }

        if (value === '%') {
          if (!prev || '+-*/%'.includes(prev[prev.length - 1])) return prev;
          return `${prev}%`;
        }

        if (value === '.') {
          const segments = prev.split(/[+\-*/%]/);
          const current = segments[segments.length - 1];
          if (current.includes('.')) return prev;
          return current === '' ? `${prev}0.` : `${prev}.`;
        }

        return `${prev}${value}`;
      });
    },
    [expression, calcResult, justEvaluated]
  );

  const previewValue = useMemo(() => {
    if (justEvaluated) return calcResult;
    if (!expression) return '0';
    const evalRes = evaluateExpression(expression);
    return evalRes.ok ? String(evalRes.value) : calcResult;
  }, [expression, calcResult, justEvaluated]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (!suspendEscape) onClose();
        return;
      }
      if (activeTab !== 'quick') return;
      const tag = e.target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable) {
        return;
      }

      if ((e.key >= '0' && e.key <= '9') || e.key === '.') {
        e.preventDefault();
        handleCalcInput(e.key);
      } else if ('+-*/%'.includes(e.key)) {
        e.preventDefault();
        handleCalcInput(e.key);
      } else if (e.key === 'x' || e.key === 'X') {
        e.preventDefault();
        handleCalcInput('*');
      } else if (e.key === 'Enter' || e.key === '=') {
        e.preventDefault();
        handleCalcInput('=');
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleCalcInput('BACK');
      } else if (e.key === 'Delete' || e.key.toLowerCase() === 'c') {
        e.preventDefault();
        handleCalcInput('AC');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, activeTab, suspendEscape, onClose, handleCalcInput]);

  const handleDragMove = useCallback((e) => {
    if (!dragRef.current.active || !panelRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    const rect = panelRef.current.getBoundingClientRect();
    const maxLeft = Math.max(8, window.innerWidth - rect.width - 8);
    const maxTop = Math.max(8, window.innerHeight - rect.height - 8);
    setPosition({
      left: Math.min(maxLeft, Math.max(8, dragRef.current.origLeft + dx)),
      top: Math.min(maxTop, Math.max(8, dragRef.current.origTop + dy)),
    });
  }, []);

  const handleDragEnd = useCallback(() => {
    dragRef.current.active = false;
    window.removeEventListener('pointermove', handleDragMove);
    window.removeEventListener('pointerup', handleDragEnd);
  }, [handleDragMove]);

  const handleDragStart = (e) => {
    if (e.button !== 0 || !panelRef.current) return;
    const rect = panelRef.current.getBoundingClientRect();
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origLeft: rect.left,
      origTop: rect.top,
    };
    window.addEventListener('pointermove', handleDragMove);
    window.addEventListener('pointerup', handleDragEnd);
  };

  useEffect(() => {
    const handleResize = () => {
      if (!position || !panelRef.current) return;
      const rect = panelRef.current.getBoundingClientRect();
      const maxLeft = Math.max(8, window.innerWidth - rect.width - 8);
      const maxTop = Math.max(8, window.innerHeight - rect.height - 8);
      if (position.left > maxLeft || position.top > maxTop) {
        setPosition({
          left: Math.min(maxLeft, Math.max(8, position.left)),
          top: Math.min(maxTop, Math.max(8, position.top)),
        });
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [position]);

  useEffect(() => {
    return () => {
      window.removeEventListener('pointermove', handleDragMove);
      window.removeEventListener('pointerup', handleDragEnd);
    };
  }, [handleDragMove, handleDragEnd]);

  const marksMetrics = useMemo(() => {
    const obs = Math.max(0, Number(marks.observation) || 0);
    const obsMax = Math.max(0, Number(marks.observationMax) || 0);
    const viva = Math.max(0, Number(marks.viva) || 0);
    const vivaMax = Math.max(0, Number(marks.vivaMax) || 0);
    const rec = Math.max(0, Number(marks.record) || 0);
    const recMax = Math.max(0, Number(marks.recordMax) || 0);

    const total = Math.round((obs + viva + rec) * 100) / 100;
    const maxTotal = Math.round((obsMax + vivaMax + recMax) * 100) / 100;
    const percentage = maxTotal > 0 ? Math.round((total / maxTotal) * 1000) / 10 : 0;
    return { total, maxTotal, percentage, gradeInfo: computeGradeInfo(percentage) };
  }, [marks]);

  const handleMarkChange = (field, value) => {
    setMarks((prev) => ({ ...prev, [field]: value }));
  };

  const handleResetMarks = () => {
    setMarks({
      observation: '0',
      observationMax: '10',
      viva: '0',
      vivaMax: '10',
      record: '0',
      recordMax: '10',
    });
  };

  if (!isOpen) return null;

  const gradeStyle = GRADE_STYLES[marksMetrics.gradeInfo.tone];
  const containerStyle = position
    ? { left: `${position.left}px`, top: `${position.top}px` }
    : undefined;
  const tabIndex = activeTab === 'quick' ? 0 : 1;

  return (
    <aside
      ref={panelRef}
      style={containerStyle}
      role="dialog"
      aria-label="Floating Lab Calculator"
      className={`liquid-glass-strong animate-modal-in fixed z-[100] w-[calc(100vw-1.5rem)] max-w-[336px] overflow-hidden rounded-[28px] ${
        position ? '' : 'bottom-4 right-3 sm:bottom-5 sm:right-5'
      }`}
    >
      {/* Draggable Header */}
      <div
        onPointerDown={handleDragStart}
        className="flex cursor-grab select-none items-center justify-between border-b border-white/12 px-4 py-3 active:cursor-grabbing"
      >
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-cyan-400/20 ring-1 ring-cyan-300/40">
            <Calculator className="h-3.5 w-3.5 text-cyan-200" />
          </span>
          <span className="text-xs font-bold tracking-wide text-white">Lab Calculator</span>
          <GripHorizontal className="h-3.5 w-3.5 text-white/35" />
        </div>

        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={onClose}
          aria-label="Close calculator"
          className="liquid-btn flex h-7 w-7 items-center justify-center text-white/75 hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Sliding Capsule Tabs */}
      <div className="px-4 pt-3">
        <div className="liquid-segment-track grid w-full grid-cols-2">
          <span
            className="liquid-segment-thumb"
            style={{
              width: 'calc(50% - 4px)',
              transform: `translateX(${tabIndex * 100}%)`,
            }}
          />
          <button
            type="button"
            onClick={() => setActiveTab('quick')}
            className={`relative z-10 rounded-full py-1.5 text-xs font-semibold transition-colors ${
              activeTab === 'quick' ? 'text-white' : 'text-white/60 hover:text-white/90'
            }`}
          >
            Quick Calc
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('marks')}
            className={`relative z-10 rounded-full py-1.5 text-xs font-semibold transition-colors ${
              activeTab === 'marks' ? 'text-white' : 'text-white/60 hover:text-white/90'
            }`}
          >
            Marks Calc
          </button>
        </div>
      </div>

      {/* Body */}
      {activeTab === 'quick' ? (
        <div className="p-4">
          <div className="liquid-glass-recessed mb-3 rounded-[20px] px-4 py-3 text-right">
            <div className="min-h-[18px] truncate font-mono text-xs text-white/55">
              {expression ? formatDisplayExpression(expression) : '\u00A0'}
            </div>
            <div
              className={`mt-0.5 truncate font-mono text-2xl font-bold tabular-nums ${
                calcError ? 'text-base text-rose-300' : 'text-white'
              }`}
            >
              {calcError || previewValue}
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2">
            {KEY_BUTTONS.map((btn) => {
              let styleClass =
                'border-white/15 bg-white/[0.08] text-white hover:bg-white/[0.16] hover:border-white/30';
              if (btn.type === 'action') {
                styleClass =
                  'border-white/15 bg-white/[0.14] text-rose-200 hover:bg-rose-500/25';
              } else if (btn.type === 'op') {
                styleClass =
                  'border-cyan-300/35 bg-cyan-400/18 text-cyan-100 hover:bg-cyan-400/28';
              } else if (btn.type === 'eq') {
                styleClass =
                  'border-white/45 bg-gradient-to-br from-cyan-400 to-emerald-400 text-slate-950 font-bold shadow-[0_8px_20px_-4px_rgba(34,211,238,0.45)] hover:brightness-110';
              }

              return (
                <button
                  key={btn.value}
                  type="button"
                  onClick={() => handleCalcInput(btn.value)}
                  className={`flex h-11 items-center justify-center rounded-full border font-mono text-sm font-semibold shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.28)] transition-all duration-200 ease-spring active:scale-95 ${styleClass} ${
                    btn.span === 2 ? 'col-span-2' : ''
                  }`}
                >
                  {btn.value === 'BACK' ? <Delete className="h-4 w-4" /> : btn.label}
                </button>
              );
            })}
          </div>
          <p className="mt-3 text-center text-[10px] text-white/45">
            Keys: 0–9, +, −, ×, ÷, %, Enter (=), Esc (close)
          </p>
        </div>
      ) : (
        <div className="space-y-3.5 p-4">
          <div className="space-y-2.5">
            <MarkRow
              label="Observation"
              value={marks.observation}
              maxValue={marks.observationMax}
              onValueChange={(v) => handleMarkChange('observation', v)}
              onMaxChange={(v) => handleMarkChange('observationMax', v)}
            />
            <MarkRow
              label="Viva"
              value={marks.viva}
              maxValue={marks.vivaMax}
              onValueChange={(v) => handleMarkChange('viva', v)}
              onMaxChange={(v) => handleMarkChange('vivaMax', v)}
            />
            <MarkRow
              label="Record"
              value={marks.record}
              maxValue={marks.recordMax}
              onValueChange={(v) => handleMarkChange('record', v)}
              onMaxChange={(v) => handleMarkChange('recordMax', v)}
            />
          </div>

          <div className="liquid-glass-recessed rounded-[20px] p-3.5">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-white/55">
                  Total Score
                </div>
                <div className="font-mono text-xl font-bold text-white tabular-nums">
                  {marksMetrics.total}
                  <span className="text-xs font-normal text-white/45">
                    /{marksMetrics.maxTotal}
                  </span>
                </div>
              </div>

              <div className="text-right">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-white/55">
                  Grade
                </div>
                <div
                  className={`font-mono text-2xl font-extrabold leading-none ${gradeStyle.gradeText}`}
                >
                  {marksMetrics.gradeInfo.grade}
                </div>
              </div>
            </div>

            <div className="mt-3">
              <div className="mb-1 flex items-center justify-between text-[11px]">
                <span className="text-white/65">Percentage</span>
                <span className="font-mono font-bold text-white tabular-nums">
                  {marksMetrics.percentage.toFixed(1)}%
                </span>
              </div>
              <div className="liquid-glass-recessed h-2 w-full overflow-hidden rounded-full">
                <div
                  style={{ width: `${Math.min(100, Math.max(0, marksMetrics.percentage))}%` }}
                  className={`h-full rounded-full bg-gradient-to-r transition-all duration-300 ease-spring ${gradeStyle.bar}`}
                />
              </div>
            </div>

            <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-2.5">
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${gradeStyle.badge}`}
              >
                <Award className="h-3 w-3" />
                {marksMetrics.gradeInfo.status}
              </span>

              <button
                type="button"
                onClick={handleResetMarks}
                className="liquid-btn inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-white/75"
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </button>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}

function MarkRow({ label, value, maxValue, onValueChange, onMaxChange }) {
  return (
    <div className="grid grid-cols-[1fr_72px_14px_64px] items-center gap-1.5 text-xs">
      <label className="font-semibold text-white/85">{label}</label>
      <input
        type="number"
        min="0"
        step="0.5"
        value={value}
        onChange={(e) => onValueChange(e.target.value)}
        aria-label={`${label} marks`}
        className="liquid-input rounded-full px-2.5 py-1.5 text-center font-mono text-xs font-bold tabular-nums"
      />
      <span className="text-center font-mono text-white/45">/</span>
      <input
        type="number"
        min="0"
        step="1"
        value={maxValue}
        onChange={(e) => onMaxChange(e.target.value)}
        aria-label={`${label} max marks`}
        title={`Max ${label} marks`}
        className="liquid-input rounded-full px-2 py-1.5 text-center font-mono text-xs text-white/80 tabular-nums"
      />
    </div>
  );
}
