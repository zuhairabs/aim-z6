import { useEffect, useMemo, useState } from 'react';
import { Download, FileSpreadsheet, RotateCcw, Search } from 'lucide-react';
import { toast } from 'sonner';
import { PageWrapper } from '../../components/layout/PageWrapper';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { downloadCsv, downloadExcel } from '../../lib/utils';
import { ANTICIPATION_PRODUCTS } from '../../data/anticipationProducts';
import type { AnticipationRow } from '../../types/anticipation';

const STORAGE_KEY = 'aim-z6-anticipation-draft-v1';

function createInitialRows(): AnticipationRow[] {
  return ANTICIPATION_PRODUCTS.map((product) => ({
    ...product,
    received: 0,
    issued: 0,
    anticipated: 0,
    notes: '',
  }));
}

function loadRows(): AnticipationRow[] {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return createInitialRows();
    const parsed = JSON.parse(saved) as AnticipationRow[];
    if (!Array.isArray(parsed) || parsed.length !== ANTICIPATION_PRODUCTS.length) return createInitialRows();
    return parsed;
  } catch {
    return createInitialRows();
  }
}

function exportRows(rows: AnticipationRow[]) {
  return rows.map((row) => ({
    PRODUCT_ID: row.id,
    PRODUCT_NAME: row.name,
    PRODUCT_CODE: row.code,
    OPENING: row.opening,
    RECEIVED: row.received,
    ISSUED: row.issued,
    ANTICIPATED: row.anticipated,
    BALANCE_AFTER_ISSUE: row.opening + row.received - row.issued,
    NOTES: row.notes,
  }));
}

export function AdminAnticipationPage() {
  const [rows, setRows] = useState<AnticipationRow[]>(loadRows);
  const [query, setQuery] = useState('');
  const [onlyEntered, setOnlyEntered] = useState(false);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(rows));
  }, [rows]);

  const filteredRows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return rows.filter((row) => {
      const matchesQuery = !needle || row.name.toLowerCase().includes(needle) || row.code.toLowerCase().includes(needle);
      const hasEntry = row.received > 0 || row.issued > 0 || row.anticipated > 0 || row.notes.trim().length > 0;
      return matchesQuery && (!onlyEntered || hasEntry);
    });
  }, [rows, query, onlyEntered]);

  const totals = useMemo(
    () => rows.reduce(
      (sum, row) => ({
        opening: sum.opening + row.opening,
        received: sum.received + row.received,
        issued: sum.issued + row.issued,
        anticipated: sum.anticipated + row.anticipated,
      }),
      { opening: 0, received: 0, issued: 0, anticipated: 0 },
    ),
    [rows],
  );

  const updateRow = (id: number, patch: Partial<AnticipationRow>) => {
    setRows((current) => current.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  };

  const handleExport = (format: 'csv' | 'excel') => {
    const output = exportRows(rows);
    if (format === 'csv') downloadCsv('aim_z6_anticipation.csv', output);
    else downloadExcel('aim_z6_anticipation.xls', output);
    toast.success(`Downloaded ${format === 'csv' ? 'CSV' : 'Excel'} report.`);
  };

  const handleReset = () => {
    if (!window.confirm('Clear all entered anticipation values and notes?')) return;
    setRows(createInitialRows());
    toast.success('Anticipation draft reset.');
  };

  return (
    <PageWrapper
      title="Anticipation"
      description="Enter opening stock, receipts, issues, and anticipated demand. Your draft is saved locally in this browser."
      actions={(
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleReset}>
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </Button>
          <Button variant="outline" size="sm" onClick={() => handleExport('csv')}>
            <Download className="h-3.5 w-3.5" />
            CSV
          </Button>
          <Button size="sm" onClick={() => handleExport('excel')}>
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Excel
          </Button>
        </div>
      )}
    >
      <div className="grid gap-3 sm:grid-cols-4">
        {[
          ['Opening', totals.opening],
          ['Received', totals.received],
          ['Issued', totals.issued],
          ['Anticipated', totals.anticipated],
        ].map(([label, value]) => (
          <Card key={String(label)} className="p-4">
            <p className="text-xs text-[#6E655F]">{label}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-[#7E655D]">{value}</p>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader className="gap-3 sm:flex-row sm:items-end sm:justify-between sm:space-y-0">
          <div>
            <CardTitle>Stock anticipation</CardTitle>
            <CardDescription>{filteredRows.length} of {rows.length} products shown. Export always includes all products.</CardDescription>
          </div>
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
            <div className="relative min-w-0 sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#807873]" />
              <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search product or code" className="h-9 pl-9 text-xs" />
            </div>
            <Button type="button" variant={onlyEntered ? 'soft' : 'outline'} size="sm" onClick={() => setOnlyEntered((value) => !value)}>
              {onlyEntered ? 'Showing entered' : 'Show entered only'}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-lg border border-[#D1C3B5]">
            <table className="w-full min-w-[920px] text-left text-xs">
              <thead className="bg-[#EEE5DA]/70 text-[#584640]">
                <tr>
                  <th className="px-3 py-2.5 font-semibold">Product</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Opening</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Received</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Issued</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Balance</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Anticipated</th>
                  <th className="px-3 py-2.5 font-semibold">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E0D8]">
                {filteredRows.map((row) => (
                  <tr key={row.id} className="hover:bg-[#FBF8F5]">
                    <td className="max-w-[300px] px-3 py-2.5">
                      <p className="font-medium text-[#302A27]">{row.name}</p>
                      <p className="mt-0.5 text-[11px] text-[#807873]">{row.code}</p>
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <Input
                        aria-label={`opening stock for ${row.name}`}
                        type="number"
                        min={0}
                        value={row.opening}
                        onChange={(e) => updateRow(row.id, { opening: Math.max(0, Number(e.target.value) || 0) })}
                        className="ml-auto h-8 w-24 text-right text-xs tabular-nums"
                      />
                    </td>
                    {(['received', 'issued'] as const).map((field) => (
                      <td key={field} className="px-3 py-2.5 text-right">
                        <Input
                          aria-label={`${field} for ${row.name}`}
                          type="number"
                          min={0}
                          value={row[field]}
                          onChange={(e) => updateRow(row.id, { [field]: Math.max(0, Number(e.target.value) || 0) })}
                          className="ml-auto h-8 w-24 text-right text-xs tabular-nums"
                        />
                      </td>
                    ))}
                    <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-[#314F6A]">{row.opening + row.received - row.issued}</td>
                    <td className="px-3 py-2.5 text-right">
                      <Input
                        aria-label={`anticipated demand for ${row.name}`}
                        type="number"
                        min={0}
                        value={row.anticipated}
                        onChange={(e) => updateRow(row.id, { anticipated: Math.max(0, Number(e.target.value) || 0) })}
                        className="ml-auto h-8 w-24 text-right text-xs tabular-nums"
                      />
                    </td>
                    <td className="px-3 py-2.5">
                      <Input
                        aria-label={`notes for ${row.name}`}
                        value={row.notes}
                        onChange={(e) => updateRow(row.id, { notes: e.target.value })}
                        placeholder="Optional"
                        className="h-8 min-w-[180px] text-xs"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </PageWrapper>
  );
}
