import React, { useEffect, useMemo, useState } from 'react';
import { Activity, Check, Download, Search, SlidersHorizontal, X } from 'lucide-react';
import { useParams } from 'react-router-dom';
import { MonitoringControls } from '../components/monitoring/MonitoringControls';
import { MetricTable } from '../components/monitoring/MetricTable';
import { useMonitoringData } from '../hooks/useMonitoringData';
import { pluginService } from '../services/api';
import { formatTelemetryDateTime } from '../utils/telemetryTime';

type Sample = { time: string; host: string; measurement: string; fields: Record<string, unknown> };
type Payload = { plugin_id: string; hosts: string[]; measurements: string[]; samples: Sample[]; sample_count: number; generated_at: string };

const CONNECTORS: Record<string, { name: string; description: string }> = {
  'telegraf-disk-monitoring': { name: 'Disk Monitoring', description: 'Filesystem capacity and disk I/O metrics across connected hosts.' },
  'telegraf-network-monitoring': { name: 'Network Monitoring', description: 'Interface traffic, packet errors, and dropped packets across connected hosts.' },
  'telegraf-mqtt-consumer': { name: 'MQTT Device Telemetry', description: 'Parsed measurements received from configured MQTT broker topics.' },
  'telegraf-modbus': { name: 'Modbus Monitoring', description: 'Register values polled from configured Modbus equipment.' },
  'telegraf-opcua': { name: 'OPC UA Monitoring', description: 'Process values read from configured OPC UA nodes.' },
  'iiiot-veda-network-diagnostics': { name: 'Network Diagnostics', description: 'Reachability, latency, ports, HTTP, DNS, certificate, and connection-state metrics.' },
  'iiiot-veda-email-monitoring': { name: 'Email Monitoring', description: 'SMTP or IMAP availability, response time, banner, and TLS certificate metrics.' },
  'iiiot-veda-server-monitoring': { name: 'Server Monitoring', description: 'Uptime, load, swap, processes, and selected service health.' },
  'iiiot-veda-desktop-monitoring': { name: 'Desktop Monitoring', description: 'Workstation operating-system and process health metrics.' },
  'iiiot-veda-docker-monitoring': { name: 'Docker Monitoring', description: 'Container state, resource usage, health, and engine metrics.' },
  'iiiot-veda-kubernetes-monitoring': { name: 'Kubernetes Monitoring', description: 'Pod and container metrics collected from the Kubernetes API.' },
  'iiiot-veda-mongodb-monitoring': { name: 'MongoDB Monitoring', description: 'MongoDB database, operation, connection, and replica-set metrics.' },
  'iiiot-veda-mysql-monitoring': { name: 'MySQL Monitoring', description: 'MySQL connections, queries, InnoDB, replication, and process metrics.' },
  'iiiot-veda-redis-monitoring': { name: 'Redis Monitoring', description: 'Redis memory, clients, persistence, replication, and command metrics.' },
  'iiiot-veda-sql-monitoring': { name: 'Generic SQL Monitoring', description: 'Metrics returned by configured read-only SQL queries.' },
  'iiiot-veda-sqlserver-monitoring': { name: 'SQL Server Monitoring', description: 'SQL Server performance counters, waits, I/O, and server metrics.' },
  'iiiot-veda-influxdb-monitoring': { name: 'InfluxDB Monitoring', description: 'InfluxDB service health, HTTP, query, write, storage, task, memory, and runtime metrics.' },
  'iiiot-veda-postgresql-monitoring': { name: 'PostgreSQL Monitoring', description: 'Database activity, transactions, cache behavior, and background writer statistics.' },
  'iiiot-veda-win-eventlog-monitoring': { name: 'Windows Event Log Monitoring', description: 'Application event records for service failures and troubleshooting.' },
  'iiiot-veda-internal-monitoring': { name: 'Telegraf Internal Monitoring', description: 'Collector health, input errors, output failures, dropped metrics, and buffer usage.' },
  'iiiot-veda-github-monitoring': { name: 'GitHub Repository Monitoring', description: 'Repository stars, forks, watchers, issues, pull requests, size, and subscriber metrics.' },
  'iiiot-veda-exec-monitoring': { name: 'Command Monitoring', description: 'Metrics emitted by a configured local executable or script.' },
  'iiiot-veda-execd-monitoring': { name: 'Streaming Command Monitoring', description: 'Metrics streamed by a configured long-running external collector.' },
  'iiiot-veda-file-ingestion': { name: 'File Metric Ingestion', description: 'Complete metric files parsed again on each collection interval.' },
  'iiiot-veda-socket-listener': { name: 'Socket Metric Listener', description: 'Metrics pushed to a configured TCP, UDP, Unix, or Unixgram socket.' },
  'iiiot-veda-http-monitoring': { name: 'HTTP Metric Collection', description: 'Metrics polled from configured HTTP endpoints.' },
  'iiiot-veda-http-listener': { name: 'HTTP Metric Listener', description: 'Metrics pushed into the configured HTTP listener.' },
  'iiiot-veda-nvidia-monitoring': { name: 'NVIDIA GPU Monitoring', description: 'GPU utilization, memory, temperature, power, and process metrics.' },
  'iiiot-veda-sensors-monitoring': { name: 'Hardware Sensors Monitoring', description: 'Linux hardware temperatures, voltages, fan speeds, and read-only ASUS fan RPM telemetry.' },
  'iiiot-veda-s7-monitoring': { name: 'Siemens S7 Monitoring', description: 'Values read from configured Siemens S7 PLC addresses.' },
  'iiiot-veda-syslog-ingestion': { name: 'Syslog Ingestion', description: 'Parsed RFC3164 and RFC5424 system and device events.' },
  'iiiot-veda-cisco-telemetry': { name: 'Cisco Model-Driven Telemetry', description: 'Streaming telemetry received from supported Cisco equipment.' },
  'iiiot-veda-system-monitoring': { name: 'Extended System Monitoring', description: 'System uptime, load averages, and logged-in user metrics.' },
  'iiiot-veda-opentelemetry': { name: 'OpenTelemetry Ingestion', description: 'OpenTelemetry metrics, logs, traces, and profiles received over gRPC.' },
  'iiiot-veda-nginx-monitoring': { name: 'NGINX Monitoring', description: 'NGINX connection and request metrics from stub_status.' },
  'iiiot-veda-csv-ingestion': { name: 'CSV Ingestion', description: 'Metrics parsed from configured CSV files.' },
  'iiiot-veda-grok-ingestion': { name: 'Grok Log Parsing', description: 'Metrics extracted from tailed logs using Grok patterns.' },
};

const display = (value: unknown) => value == null ? '—' : typeof value === 'object' ? JSON.stringify(value) : String(value);
const fieldLabel = (field: string) => field.replaceAll('_', ' ').replace(/\b\w/g, letter => letter.toUpperCase());
const DEFAULT_FIELD_COUNT = 8;

export const ConnectorTelemetryPage: React.FC = () => {
  const { pluginId = '' } = useParams();
  const connector = CONNECTORS[pluginId];
  const [host, setHost] = useState('');
  const [measurement, setMeasurement] = useState('');
  const fetcher = React.useCallback((minutes: number, limit: number, signal: AbortSignal) => pluginService.getConnectorTelemetry(pluginId, minutes, limit, measurement, signal), [pluginId, measurement]);
  const monitor = useMonitoringData<Payload>(fetcher, connector?.name || 'Connector');
  const [parameterSearch, setParameterSearch] = useState('');
  const [parametersOpen, setParametersOpen] = useState(false);
  const [selectedFieldNames, setSelectedFieldNames] = useState<string[]>([]);
  const samples = useMemo(() => (monitor.data?.samples || []).filter(row => (!host || row.host === host) && (!measurement || row.measurement === measurement)), [monitor.data, host, measurement]);
  const allFieldNames = useMemo(() => [...new Set(samples.flatMap(row => Object.keys(row.fields)))], [samples]);
  const fieldCounts = useMemo(() => new Map(allFieldNames.map(field => [field, samples.filter(row => row.fields[field] != null).length])), [allFieldNames, samples]);
  const recommendedFieldNames = useMemo(() => [...allFieldNames]
    .sort((left, right) => (fieldCounts.get(right) || 0) - (fieldCounts.get(left) || 0) || left.localeCompare(right))
    .slice(0, DEFAULT_FIELD_COUNT), [allFieldNames, fieldCounts]);
  const selectionStorageKey = `iiiot-veda:connector-fields:${pluginId}:${measurement || 'all'}`;
  const fieldSignature = JSON.stringify(allFieldNames);
  const recommendedFieldSignature = JSON.stringify(recommendedFieldNames);

  useEffect(() => {
    const availableFields: string[] = JSON.parse(fieldSignature);
    const recommendedFields: string[] = JSON.parse(recommendedFieldSignature);
    if (!availableFields.length) {
      setSelectedFieldNames([]);
      return;
    }
    try {
      const storedValue = window.localStorage.getItem(selectionStorageKey);
      if (storedValue == null) {
        setSelectedFieldNames(recommendedFields);
        window.localStorage.setItem(selectionStorageKey, JSON.stringify(recommendedFields));
        return;
      }
      const stored = JSON.parse(storedValue);
      const validStored = Array.isArray(stored) ? availableFields.filter(field => stored.includes(field)) : [];
      setSelectedFieldNames(validStored);
    } catch {
      setSelectedFieldNames(recommendedFields);
    }
  }, [selectionStorageKey, fieldSignature, recommendedFieldSignature]);

  const saveFieldSelection = (fields: string[]) => {
    const ordered = allFieldNames.filter(field => fields.includes(field));
    setSelectedFieldNames(ordered);
    try { window.localStorage.setItem(selectionStorageKey, JSON.stringify(ordered)); } catch { /* Browser storage may be unavailable. */ }
  };
  const filteredFieldNames = useMemo(() => {
    const query = parameterSearch.trim().toLowerCase();
    return [...allFieldNames].sort((left, right) => left.localeCompare(right)).filter(field => !query || field.toLowerCase().includes(query) || fieldLabel(field).toLowerCase().includes(query));
  }, [allFieldNames, parameterSearch]);
  const visibleFieldNames = allFieldNames.filter(field => selectedFieldNames.includes(field));
  const recent = samples.slice(-250).reverse();
  const exportCsv = () => {
    const headers = ['time', 'host', 'measurement', ...visibleFieldNames];
    const quote = (value: unknown) => `"${display(value).replace(/^[=+@-]/, "'$&").replaceAll('"', '""')}"`;
    const csv = [headers.map(quote).join(','), ...samples.map(row => [formatTelemetryDateTime(row.time), row.host, row.measurement, ...visibleFieldNames.map(field => row.fields[field])].map(quote).join(','))].join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = `${pluginId}-telemetry.csv`; anchor.click(); URL.revokeObjectURL(url);
  };
  if (!connector) return <div className="p-6 text-sm text-red-600">Unsupported connector.</div>;
  return <div className="min-h-full space-y-5 bg-canvas p-6">
    <header className="flex flex-wrap items-start justify-between gap-4"><div><h1 className="flex items-center gap-2 text-2xl font-extrabold text-ink"><Activity className="text-teal" />{connector.name}</h1><p className="mt-1 text-sm text-muted">{connector.description}</p></div><div className="flex flex-wrap gap-2"><MonitoringControls {...monitor} /><span className={`rounded-lg border border-border-color px-3 py-2 text-xs ${monitor.error ? 'text-red-600' : 'text-green'}`}>{monitor.error ? 'Unavailable' : monitor.refreshSeconds ? 'Live' : 'Paused'}</span></div></header>
    <div className="flex flex-wrap items-center gap-3"><label className="text-sm text-muted">Host <select value={host} onChange={event => setHost(event.target.value)} className="ml-2 rounded-lg border border-border-color bg-panel p-2"><option value="">All hosts</option>{(monitor.data?.hosts || []).map(value => <option key={value}>{value}</option>)}</select></label><label className="text-sm text-muted">Measurement <select value={measurement} onChange={event => setMeasurement(event.target.value)} className="ml-2 rounded-lg border border-border-color bg-panel p-2"><option value="">All measurements</option>{(monitor.data?.measurements || []).map(value => <option key={value}>{value}</option>)}</select></label><button type="button" disabled={!allFieldNames.length} onClick={() => setParametersOpen(open => !open)} aria-expanded={parametersOpen} className="flex items-center gap-2 rounded-lg border border-border-color bg-panel px-3 py-2 text-sm font-semibold text-slate-600 disabled:opacity-50"><SlidersHorizontal size={16} />Parameters <span className="rounded-full bg-teal-tint px-2 py-0.5 text-[10px] font-bold text-teal-deep">{visibleFieldNames.length}/{allFieldNames.length}</span></button><button disabled={!samples.length} onClick={exportCsv} className="ml-auto flex items-center gap-2 rounded-lg border border-border-color bg-panel px-3 py-2 text-sm disabled:opacity-50"><Download size={16} />Export view</button></div>
    {parametersOpen && <section className="rounded-xl border border-border-color bg-panel p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-bold text-ink">Choose parameters</h2><p className="mt-1 text-xs text-muted">Only selected parameters appear in the table and CSV export. Your choice is saved for this plugin and measurement.</p></div><button type="button" onClick={() => setParametersOpen(false)} aria-label="Close parameter selector" className="rounded-lg p-1.5 text-muted hover:bg-slate-100"><X size={18} /></button></div>
      <div className="mt-4 flex flex-wrap items-center gap-2"><label className="relative min-w-[240px] flex-1"><Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" /><input value={parameterSearch} onChange={event => setParameterSearch(event.target.value)} placeholder="Search parameters" className="w-full rounded-lg border border-border-color py-2 pl-9 pr-3 text-sm outline-none focus:border-teal" /></label><button type="button" onClick={() => saveFieldSelection(recommendedFieldNames)} className="rounded-lg border border-border-color px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50">Recommended</button><button type="button" onClick={() => saveFieldSelection(allFieldNames)} className="rounded-lg border border-border-color px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50">Select all</button><button type="button" onClick={() => saveFieldSelection([])} className="rounded-lg border border-border-color px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50">Clear</button></div>
      <div className="mt-3 grid max-h-56 gap-2 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{filteredFieldNames.map(field => { const selected = visibleFieldNames.includes(field); const populated = fieldCounts.get(field) || 0; return <label key={field} className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 transition-colors ${selected ? 'border-teal/40 bg-teal-tint' : 'border-border-color hover:bg-slate-50'}`}><input type="checkbox" checked={selected} onChange={() => saveFieldSelection(selected ? selectedFieldNames.filter(value => value !== field) : [...selectedFieldNames, field])} className="sr-only" /><span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${selected ? 'border-teal bg-teal text-white' : 'border-slate-300 bg-white'}`}>{selected && <Check size={12} strokeWidth={3} />}</span><span className="min-w-0 flex-1"><span className="block truncate text-xs font-semibold text-slate-700" title={field}>{fieldLabel(field)}</span><span className="block truncate font-mono text-[9px] text-faint" title={field}>{field}</span></span><span className="shrink-0 text-[9px] text-faint">{populated}/{samples.length}</span></label>; })}</div>
      {!filteredFieldNames.length && <p className="py-5 text-center text-xs text-muted">No parameters match “{parameterSearch}”.</p>}
    </section>}
    {monitor.error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{monitor.error}</p>}
    {!monitor.loading && !monitor.error && !samples.length && <p className="rounded-xl border border-border-color bg-panel p-8 text-center text-sm text-muted">No connector samples were found. Check the connector settings in the downloaded bundle and confirm that the source is reachable.</p>}
    <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><div className="rounded-xl border border-border-color bg-panel p-4"><p className="text-sm text-muted">Samples</p><strong className="mt-2 block text-2xl">{samples.length.toLocaleString()}</strong></div><div className="rounded-xl border border-border-color bg-panel p-4"><p className="text-sm text-muted">Hosts</p><strong className="mt-2 block text-2xl">{new Set(samples.map(row => row.host)).size}</strong></div><div className="rounded-xl border border-border-color bg-panel p-4"><p className="text-sm text-muted">Measurements</p><strong className="mt-2 block text-2xl">{new Set(samples.map(row => row.measurement)).size}</strong></div><div className="rounded-xl border border-border-color bg-panel p-4"><p className="text-sm text-muted">Metric fields</p><strong className="mt-2 block text-2xl">{allFieldNames.length.toLocaleString()}</strong></div></section>
    <section className="overflow-hidden rounded-xl border border-border-color bg-panel"><div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-color p-4"><h2 className="font-bold text-ink">Recent connector metrics</h2><span className="text-xs text-muted">Showing {visibleFieldNames.length} of {allFieldNames.length} parameters</span></div>{!visibleFieldNames.length && allFieldNames.length > 0 && <p className="border-b border-amber-100 bg-amber-50 px-4 py-2 text-xs text-amber-800">No parameters are selected. Open Parameters to choose the values you want to display.</p>}<MetricTable stickyColumnCount={3} headers={['Time (Asia/Kolkata)', 'Host', 'Measurement', ...visibleFieldNames.map(fieldLabel)]} rows={recent.map(row => [formatTelemetryDateTime(row.time), row.host, row.measurement, ...visibleFieldNames.map(field => display(row.fields[field]))])} empty="No connector metrics available." /></section>
    <p className="text-xs text-muted">Showing up to 250 recent rows and {visibleFieldNames.length} selected parameters. CSV export follows the current host, measurement and parameter filters. {allFieldNames.length.toLocaleString()} parameters were discovered. The API retains up to 5,000 rows per request. Last refreshed: {monitor.data?.generated_at ? formatTelemetryDateTime(monitor.data.generated_at) : '—'}.</p>
  </div>;
};
