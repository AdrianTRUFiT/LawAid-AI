import JSZip from 'jszip';
import { normalizeData } from './logic';
import type { AppData } from './types';
import { fileStore } from './fileStore';
import { todayISO } from './utils';

/** Build a .zip backup containing data.json and every stored document file. */
export async function exportBackup(data: AppData): Promise<{ blob: Blob; filename: string; missing: number }> {
  const zip = new JSZip();
  zip.file('data.json', JSON.stringify(data, null, 2));
  let missing = 0;
  for (const d of data.documents) {
    if (!d.fileName) continue;
    try {
      const blob = await fileStore.get(d.id);
      if (blob) zip.file(`files/${d.id}`, blob);
      else missing++;
    } catch {
      missing++;
    }
  }
  zip.file(
    'README.txt',
    'LawAidAI backup.\n\nTo restore: open LawAidAI, go to Settings & backup, and choose "Restore from backup".\n' +
      'data.json holds your case information; the files/ folder holds your documents.\n',
  );
  const blob = await zip.generateAsync({ type: 'blob' });
  return { blob, filename: `lawaid-backup-${todayISO()}.zip`, missing };
}

/** Read a backup (.zip or .json). Returns normalized data plus a function that restores files. */
export async function readBackup(file: File): Promise<{ data: AppData; restoreFiles: () => Promise<number> }> {
  const isZip = file.name.toLowerCase().endsWith('.zip') || file.type.includes('zip');
  if (!isZip) {
    const text = await file.text();
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new Error('That file is not a LawAidAI backup.');
    }
    const data = normalizeData(parsed);
    if (!data.cases.length) throw new Error('No cases were found in that backup.');
    return { data, restoreFiles: async () => 0 };
  }
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(file);
  } catch {
    throw new Error('That zip file could not be opened.');
  }
  const json = zip.file('data.json');
  if (!json) throw new Error('That zip file is not a LawAidAI backup (data.json is missing).');
  let parsed: unknown;
  try {
    parsed = JSON.parse(await json.async('string'));
  } catch {
    throw new Error('The backup data is damaged.');
  }
  const data = normalizeData(parsed);
  if (!data.cases.length) throw new Error('No cases were found in that backup.');
  return {
    data,
    restoreFiles: async () => {
      let n = 0;
      for (const d of data.documents) {
        const f = zip.file(`files/${d.id}`);
        if (!f) continue;
        const blob = await f.async('blob');
        await fileStore.put(d.id, d.fileType ? new Blob([blob], { type: d.fileType }) : blob);
        n++;
      }
      return n;
    },
  };
}
