import React from 'react';

type MetricTableProps = {
  headers: string[];
  rows: string[][];
  empty: string;
  stickyColumnCount?: number;
};

const stickyColumnWidths = [190, 130, 220];

const stickyStyle = (index: number, stickyColumnCount: number): React.CSSProperties | undefined => {
  if (index >= stickyColumnCount) return undefined;
  return {
    left: stickyColumnWidths.slice(0, index).reduce((total, width) => total + width, 0),
    minWidth: stickyColumnWidths[index] || 140,
    width: stickyColumnWidths[index] || 140,
  };
};

export const MetricTable: React.FC<MetricTableProps> = ({ headers, rows, empty, stickyColumnCount = 0 }) => (
  <div className="max-h-[420px] overflow-auto">
    <table className="w-full min-w-[720px] whitespace-nowrap text-left text-[10px]">
      <thead className="sticky top-0 z-20 bg-[#F8FAFD] text-slate-500">
        <tr>{headers.map((header, index) => <th key={header} style={stickyStyle(index, stickyColumnCount)} className={`px-4 py-2.5 font-bold ${index < stickyColumnCount ? 'sticky z-30 bg-[#F8FAFD]' : ''} ${index === stickyColumnCount - 1 ? 'border-r border-[#E3E7F0]' : ''}`}>{header}</th>)}</tr>
      </thead>
      <tbody>{rows.map((row, rowIndex) => <tr key={`${row[0]}-${rowIndex}`} className="border-t border-[#EDF1F6] hover:bg-slate-50/70">{row.map((cell, cellIndex) => <td key={`${cellIndex}-${cell}`} style={stickyStyle(cellIndex, stickyColumnCount)} className={`px-4 py-2.5 ${cellIndex === 0 ? 'font-bold text-slate-700' : 'text-slate-600'} ${cellIndex < stickyColumnCount ? 'sticky z-10 bg-white' : ''} ${cellIndex === stickyColumnCount - 1 ? 'border-r border-[#E3E7F0]' : ''}`}>{cell}</td>)}</tr>)}</tbody>
    </table>
    {rows.length === 0 && <div className="p-8 text-center text-xs text-slate-400">{empty}</div>}
  </div>
);
