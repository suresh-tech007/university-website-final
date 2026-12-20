import { useCallback, useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import { Info, Percent, Plus, RotateCcw, Save, Trash2, ShieldAlert } from 'lucide-react';
import { settingsApi } from '../../services/endpoints.js';
import { useQuery } from '../../hooks/useQuery.js';
import { Button, Input, Spinner, ErrorState, ConfirmDialogHost } from '../../components/ui/index.jsx';
import { openConfirm } from '../../features/ui/uiSlice.js';
import { getErrorMessage } from '../../utils/format.js';

export default function Settings() {
  const dispatch = useDispatch();
  const perms = useSelector((state) => state.auth.user?.permissions || []);
  const canWrite = perms.includes('settings:write');
  const [rows, setRows] = useState([]);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [dirty, setDirty] = useState(false);

  const fetcher = useCallback(() => settingsApi.grades(), []);
  const { data, loading, error, refetch } = useQuery(fetcher, []);

  useEffect(() => {
    if (!data) return;
    setRows(data.map((g) => ({
      grade: g.grade || '', label: g.label || '', minPercentage: g.minPercentage ?? 0, maxPercentage: g.maxPercentage ?? 100,
      gradePoint: g.gradePoint ?? 0, isActive: g.isActive !== false,
    })));
    setDirty(false);
  }, [data]);

  const update = (index, field, value) => {
    setRows((list) => list.map((r, i) => (i === index ? { ...r, [field]: value } : r)));
    setDirty(true);
  };

  const addRow = () => {
    setRows((list) => [...list, { grade: '', label: '', minPercentage: 0, maxPercentage: 0, gradePoint: 0, isActive: true }]);
    setDirty(true);
  };

  const removeRow = (index) => { setRows((list) => list.filter((_, i) => i !== index)); setDirty(true); };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = rows.map((r) => ({
        grade: r.grade, label: r.label, minPercentage: Number(r.minPercentage), maxPercentage: Number(r.maxPercentage),
        gradePoint: Number(r.gradePoint), isActive: r.isActive,
      }));
      const res = await settingsApi.updateGrades(payload);
      toast.success(res.message || 'Grading scale updated');
      setDirty(false);
      refetch();
    } catch (err) { toast.error(getErrorMessage(err, 'Could not update the grading scale')); }
    finally { setSaving(false); }
  };

  const handleReset = () => {
    dispatch(openConfirm({
      title: 'Reset grading scale to defaults?',
      message: 'The current grading scale will be replaced with the University default scale (A+ 85%, A 75%, B+ 65%, B 55%, C 45%, D 33%, F below 33%). Existing published results are not recalculated automatically.',
      confirmLabel: 'Reset to Defaults', tone: 'danger',
      onConfirm: async () => {
        setResetting(true);
        try { const res = await settingsApi.resetGrades(); toast.success(res.message || 'Grading scale reset'); refetch(); }
        catch (err) { toast.error(getErrorMessage(err)); }
        finally { setResetting(false); }
      },
    }));
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Administration</p>
          <h1 className="mt-1 font-display text-2xl font-bold text-ink sm:text-3xl">Grading Scale</h1>
          <p className="mt-1 text-sm text-ink-light">Grade bands, grade points and percentage ranges used when results are computed. New entries and edited results use this scale immediately.</p>
        </div>
        {canWrite && (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" icon={RotateCcw} loading={resetting} onClick={handleReset}>Reset to Defaults</Button>
            <Button icon={Save} loading={saving} onClick={handleSave} disabled={!dirty}>Save Grading Scale</Button>
          </div>
        )}
      </div>

      <div className="flex items-start gap-2.5 rounded-xl border border-gold-200 bg-gold-50 px-4 py-3 text-xs leading-relaxed text-amber-900">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-gold-700" />
        <p>Each grade needs a unique name and a percentage range that does not overlap other grades. A subject is marked <strong>FAIL</strong> when obtained marks are below its minimum pass marks; the overall result status uses the lowest grade band (pass mark = minimum percentage of the lowest active grade). A grade point of 0 marks a failing grade. Changing the scale does not rewrite already-published result sheets until they are re-saved or re-imported.</p>
      </div>

      {loading && !data && <div className="card flex justify-center py-16"><Spinner className="h-8 w-8" label="Loading grading scale…" /></div>}
      {error && !data && <div className="card"><ErrorState message="Could not load the grading scale." onRetry={refetch} /></div>}

      {data && (
        <form onSubmit={handleSave} className="card overflow-hidden">
          <div className="card-header">
            <div className="flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-maroon-50 text-maroon-700"><Percent className="h-4 w-4" /></span>
              <div>
                <h2 className="card-title">Grade Bands</h2>
                <p className="text-xs text-ink-light">{rows.length} grade(s) configured {dirty && <span className="font-semibold text-amber-700">· unsaved changes</span>}</p>
              </div>
            </div>
            {canWrite && <Button variant="outline" size="sm" icon={Plus} onClick={addRow}>Add Grade</Button>}
          </div>
          <div className="table-wrap">
            <table className="table min-w-[760px]">
              <thead>
                <tr><th>Grade</th><th>Description</th><th>Minimum %</th><th>Maximum %</th><th>Grade Point</th><th>Active</th><th className="w-12" /></tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i}>
                    <td><input className="input h-9 w-20 text-center font-mono font-bold uppercase" value={r.grade} disabled={!canWrite} onChange={(e) => update(i, 'grade', e.target.value.toUpperCase())} placeholder="A+" aria-label={`Grade ${i + 1} name`} /></td>
                    <td><input className="input h-9 w-full min-w-[160px]" value={r.label} disabled={!canWrite} onChange={(e) => update(i, 'label', e.target.value)} placeholder="e.g. Outstanding" aria-label={`Grade ${i + 1} description`} /></td>
                    <td><input className="input h-9 w-24 text-center" type="number" step="0.001" min="0" max="100" value={r.minPercentage} disabled={!canWrite} onChange={(e) => update(i, 'minPercentage', e.target.value)} aria-label={`Grade ${i + 1} minimum percentage`} /></td>
                    <td><input className="input h-9 w-24 text-center" type="number" step="0.001" min="0" max="100" value={r.maxPercentage} disabled={!canWrite} onChange={(e) => update(i, 'maxPercentage', e.target.value)} aria-label={`Grade ${i + 1} maximum percentage`} /></td>
                    <td><input className="input h-9 w-24 text-center" type="number" step="0.1" min="0" max="10" value={r.gradePoint} disabled={!canWrite} onChange={(e) => update(i, 'gradePoint', e.target.value)} aria-label={`Grade ${i + 1} grade point`} /></td>
                    <td className="text-center"><input type="checkbox" className="h-4 w-4 rounded border-line accent-maroon-700" checked={r.isActive} disabled={!canWrite} onChange={(e) => update(i, 'isActive', e.target.checked)} aria-label={`Grade ${i + 1} active`} /></td>
                    <td>{canWrite && <button type="button" className="btn-icon hover:bg-red-50 hover:text-red-600" onClick={() => removeRow(i)} title="Remove grade" aria-label={`Remove grade ${i + 1}`}><Trash2 className="h-4 w-4" /></button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!canWrite && (
            <div className="flex items-center gap-2 border-t border-line bg-cream-50 px-5 py-3 text-xs text-ink-light">
              <ShieldAlert className="h-4 w-4 shrink-0 text-amber-600" />You have read-only access to the grading scale. Only a Super Admin can change it.
            </div>
          )}
          {canWrite && (
            <div className="flex items-center justify-end gap-2 border-t border-line bg-cream-50 px-5 py-3.5">
              <Button type="button" variant="outline" onClick={() => { setRows(data.map((g) => ({ grade: g.grade || '', label: g.label || '', minPercentage: g.minPercentage ?? 0, maxPercentage: g.maxPercentage ?? 100, gradePoint: g.gradePoint ?? 0, isActive: g.isActive !== false }))); setDirty(false); }} disabled={!dirty}>Discard Changes</Button>
              <Button type="submit" icon={Save} loading={saving} disabled={!dirty}>Save Grading Scale</Button>
            </div>
          )}
        </form>
      )}
      <ConfirmDialogHost />
    </div>
  );
}
