import { useState } from 'react';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { Download } from 'lucide-react';

const ReportSaver = registerPlugin('ReportSaver');

function csvCell(value) {
  let text = String(value ?? '');
  // Keep spreadsheet applications from evaluating user-entered formulas.
  if (typeof value === 'string' && /^\s*[=+@-]/.test(text) && !/^-\d+(\.\d+)?$/.test(text)) {
    text = "'" + text;
  }
  return '"' + text.replaceAll('"', '""') + '"';
}

async function saveReport(filename, rows) {
  const csv = '\uFEFF' + rows.map(row => row.map(csvCell).join(',')).join('\r\n');
  if (Capacitor.getPlatform() === 'android') {
    await ReportSaver.save({ filename, csv });
    return;
  }

  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  link.download = filename;
  document.body.appendChild(link);
  try {
    link.click();
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  }
}

export default function CsvExportButton({ filename, getRows, disabled, label = 'Export' }) {
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  async function handleExport() {
    setSaving(true);
    setFailed(false);
    try {
      await saveReport(filename, getRows());
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <button type="button" className="btn-secondary" onClick={handleExport} disabled={disabled || saving}>
        <Download size={18} /> {saving ? 'Saving…' : label}
      </button>
      {failed && <div role="alert" className="alert alert-error">Could not save the CSV. Please try again.</div>}
    </div>
  );
}
