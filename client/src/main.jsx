import React, { useEffect, useState, useCallback, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { Activity, AlertTriangle, ArrowRight, Beaker, CheckCircle2, ChevronRight, Cloud, Globe2, LayoutGrid, ListFilter, Menu, Plus, RefreshCw, Search, Trash2, X, Zap, Server, Pencil, Radio, ShieldCheck, Gauge } from 'lucide-react';
import { api, post, put } from './api';
import './styles.css';

const STATUS = {
  healthy: 'Operational', degraded: 'Degraded', down: 'Down', unknown: 'Not checked',
};
const SCENARIOS = [
  ['healthy', 'Healthy response', 'HTTP 200', 'healthy'],
  ['slow', 'Latency spike', '5,300 ms', 'degraded'],
  ['server-error', 'Server error', 'HTTP 500', 'down'],
  ['unavailable', 'Service unavailable', 'HTTP 503', 'down'],
  ['auth', 'Access denied', 'HTTP 403', 'down'],
  ['timeout', 'Request timeout', 'No response', 'down'],
  ['dns', 'DNS failure', 'Unresolved host', 'down'],
];
const timeAgo = value => {
  if (!value) return 'Not checked yet';
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(value)) / 1000));
  if (seconds < 60) return 'Just now';
  if (seconds < 3600) return Math.floor(seconds / 60) + ' min ago';
  if (seconds < 86400) return Math.floor(seconds / 3600) + ' hr ago';
  return new Date(value).toLocaleDateString();
};
const duration = i => { const secs = Math.max(0, Math.floor((new Date(i.resolvedAt || Date.now()) - new Date(i.startedAt)) / 1000)); return secs < 60 ? secs + 's' : Math.floor(secs / 60) + 'm ' + secs % 60 + 's'; };
const formatTime = v => new Date(v).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
const metric = (n, suffix) => n == null ? '—' : n + suffix;
function Badge({ status, text }) {
  return <span className={'badge ' + status}><span className="dot"/>{text || STATUS[status] || status}</span>;
}

function App() {
  const [page, setPage] = useState('overview');
  const [services, setServices] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [modeFilter, setModeFilter] = useState('all');
  const [incidentFilter, setIncidentFilter] = useState('all');
  const [selectedId, setSelectedId] = useState(null);
  const [checks, setChecks] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState('');
  const [busy, setBusy] = useState(null);
  const busyRef = useRef(false);
  const [modal, setModal] = useState(null);
  const [mobileMenu, setMobileMenu] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const [nextServices, nextIncidents] = await Promise.all([api('/services'), api('/incidents')]);
      setServices(nextServices); setIncidents(nextIncidents); setError('');
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => {
    refresh();
    const interval = setInterval(refresh, 15000);
    return () => clearInterval(interval);
  }, [refresh]);

  const selected = services.find(s => s._id === selectedId);
  useEffect(() => {
    if (!selectedId) return;
    let active = true;
    setHistoryLoading(true); setHistoryError('');
    api('/services/' + selectedId + '/checks')
      .then(data => { if (active) setChecks(data); })
      .catch(e => { if (active) { setChecks([]); setHistoryError(e.message); } })
      .finally(() => { if (active) setHistoryLoading(false); });
    return () => { active = false; };
  }, [selectedId, selected?.lastCheckedAt]);
  useEffect(() => {
    if (!selectedId || modal) return;
    const close = event => { if (event.key === 'Escape') setSelectedId(null); };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [selectedId, modal]);
  useEffect(() => {
    if (!toast) return;
    const timeout = setTimeout(() => setToast(''), 4000);
    return () => clearTimeout(timeout);
  }, [toast]);

  async function action(key, fn, message) {
    if (busyRef.current) return;
    busyRef.current = true; setBusy(key); setError('');
    try { await fn(); await refresh(); if (message) setToast(message); }
    catch (e) { setError(e.message); }
    finally { busyRef.current = false; setBusy(null); }
  }
  function run(id) { return action(id, () => post('/services/' + id + '/check'), 'Health check completed'); }
  function createLab() {
    return action('create-lab', async () => {
      const s = await post('/services', { name: 'Checkout API · Lab', mode: 'lab', thresholdMs: 800 });
      await post('/services/' + s._id + '/check');
      setSelectedId(null); setPage('lab');
    }, 'Scenario Lab created');
  }
  function navigate(p) { setPage(p); setMobileMenu(false); setSelectedId(null); setSearch(''); }
  function inspect(id) { setSelectedId(id); setChecks([]); }
  const filtered = services.filter(s => (modeFilter === 'all' || s.mode === modeFilter)
    && (statusFilter === 'all' || s.status === statusFilter)
    && (s.name + ' ' + s.url).toLowerCase().includes(search.toLowerCase()));
  const scoped = services.filter(s => modeFilter === 'all' || s.mode === modeFilter);
  const open = incidents.filter(i => i.status === 'open');
  const total = scoped.length;
  const operational = scoped.filter(s => s.status === 'healthy').length;
  const degraded = scoped.filter(s => s.status === 'degraded').length;
  const down = scoped.filter(s => s.status === 'down').length;
  const labServices = services.filter(s => s.mode === 'lab');
  const scopedOpen = open.filter(i => scoped.some(s => s._id === i.service));
  const currentIncidents = incidents.filter(i => incidentFilter === 'all' || i.status === incidentFilter);

  return <div className="shell">
    {mobileMenu && <div className="mobile-overlay" onClick={() => setMobileMenu(false)}/>}
    <aside className={'sidebar ' + (mobileMenu ? 'show' : '')}>
      <div className="brand"><div className="logo"><Activity size={23}/></div><div><strong>CloudPulse<span>.</span></strong><small>INCIDENT RADAR</small></div></div>
      <div className="nav-label">WORKSPACE</div>
      <nav>
        {[['overview', LayoutGrid, 'Overview'], ['incidents', AlertTriangle, 'Incidents'], ['lab', Beaker, 'Scenario Lab']].map(([id, Icon, label]) => <button key={id} onClick={() => navigate(id)} className={'nav-item ' + (page === id ? 'active' : '')}><Icon size={18}/><span>{label}</span>{id === 'incidents' && open.length > 0 && <span className="nav-count">{open.length}</span>}</button>)}
      </nav>
      <div className="sidebar-bottom"><div className="engine-icon"><Radio size={17}/></div><div><strong>Monitoring engine</strong><small><span className={'dot ' + (error ? 'red' : '')}/>{error ? 'Check connection' : 'API polling every 15s'}</small></div></div>
    </aside>
    <main className="main">
      <header className="topbar"><div className="breadcrumb"><button className="icon-button mobile-toggle" onClick={() => setMobileMenu(true)} aria-label="Open menu"><Menu size={20}/></button><Cloud size={19}/><span>Workspace</span><ChevronRight size={15}/><strong>{page === 'overview' ? 'Overview' : page === 'incidents' ? 'Incidents' : 'Scenario Lab'}</strong></div><div className="top-actions"><button onClick={refresh} className="icon-button" title="Refresh data" aria-label="Refresh data"><RefreshCw size={17}/></button><span className="top-status"><span className={'dot ' + (error ? 'red' : '')}/>{error ? 'Connection issue' : 'Connected'}</span></div></header>
      <div className="content">
        <div className="heading">
          <div><h1>{page === 'overview' ? 'Service overview' : page === 'incidents' ? 'Incident radar' : 'Scenario Lab'}</h1><p>{page === 'overview' ? 'Know what is working, what is failing, and what to do next.' : page === 'incidents' ? 'Investigate detected symptoms and follow each incident to recovery.' : 'Safely inject simulated failures and watch the diagnosis engine respond.'}</p></div>
          {page === 'overview' && <button className="primary" onClick={() => setModal({ mode: 'live', thresholdMs: 800 })}><Plus size={19}/> Add service</button>}
          {page === 'lab' && <button className="primary" disabled={!!busy} onClick={createLab}><Plus size={19}/> Create lab service</button>}
        </div>
        {error && <div className="notice error" role="alert"><AlertTriangle size={19}/><span>{error}</span><button className="icon-button" onClick={() => setError('')} aria-label="Dismiss error"><X size={17}/></button></div>}
        {loading ? <div className="empty"><RefreshCw className="spin" size={24}/><h3>Connecting to CloudPulse…</h3></div> : <>
          {page === 'overview' && <>
            <div className="scope-row"><div className="segmented" aria-label="Service type">{['all','live','lab'].map(m => <button key={m} className={modeFilter === m ? 'active' : ''} onClick={() => setModeFilter(m)}>{m === 'all' ? 'All services' : m === 'live' ? 'Live' : 'Lab'}</button>)}</div><span className="muted small">Metrics include the selected service type.</span></div>
            <div className="metrics">
              <Metric icon={Server} label="Monitored services" value={total} tint="blue" detail="Registered endpoints"/>
              <Metric icon={CheckCircle2} label="Operational" value={operational} tint="green" detail={total ? Math.round(operational / total * 100) + '% currently healthy' : 'No checks yet'}/>
              <Metric icon={Activity} label="Degraded / down" value={degraded + down} tint="orange" detail={degraded + ' degraded · ' + down + ' down'}/>
              <Metric icon={AlertTriangle} label="Open incidents" value={scopedOpen.length} tint="red" detail="Needs investigation"/>
            </div>
            {services.length === 0 && <div className="welcome"><div className="welcome-icon"><Zap size={28}/></div><div><h2>Start with your first health check</h2><p>Monitor a public HTTP endpoint or try the Scenario Lab, where you can safely reproduce a failure and recovery in seconds.</p></div><button className="secondary" onClick={() => navigate('lab')}>Try the lab <ArrowRight size={17}/></button></div>}
            <section className="panel service-panel">
              <div className="panel-head"><div><h2>Service inventory</h2><p>Latest check and availability over the last 24 hours.</p></div><div className="table-tools"><div className="search"><Search size={16}/><input aria-label="Search services" placeholder="Search services…" value={search} onChange={e => setSearch(e.target.value)}/></div><div className="select-wrap"><ListFilter size={16}/><select aria-label="Filter status" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}><option value="all">All statuses</option>{Object.entries(STATUS).map(([k,v]) => <option key={k} value={k}>{v}</option>)}</select></div></div></div>
              {filtered.length ? <div className="table-scroll"><table><thead><tr><th>Service</th><th>Status</th><th>Availability</th><th>Response</th><th>Last check</th><th>Actions</th></tr></thead><tbody>{filtered.map(s => <tr key={s._id}><td><button className="service-link" onClick={() => inspect(s._id)}><span className={'service-icon ' + s.mode}>{s.mode === 'lab' ? <Beaker size={18}/> : <Globe2 size={18}/>}</span><span><strong>{s.name}</strong><small>{s.mode === 'lab' ? 'Lab simulation' : s.url}</small></span></button></td><td><Badge status={s.status}/></td><td><span className="num">{metric(s.metrics?.uptime, '%')}</span><div className="mini-bar"><div style={{ width: (s.metrics?.uptime || 0) + '%', background: s.status === 'down' ? 'var(--red)' : 'var(--green)' }}/></div></td><td className="num">{metric(s.responseMs, ' ms')}</td><td className="muted">{timeAgo(s.lastCheckedAt)}</td><td><div className="actions"><button disabled={!!busy} className="icon-button" title="Run check" aria-label={'Run check for ' + s.name} onClick={() => run(s._id)}><RefreshCw size={16} className={busy === s._id ? 'spin' : ''}/></button><button className="icon-button" title="Service details" aria-label={'Details for ' + s.name} onClick={() => inspect(s._id)}><ChevronRight size={18}/></button></div></td></tr>)}</tbody></table></div> : <div className="empty"><Server size={29}/><h3>{services.length ? 'No matching services' : 'No services registered'}</h3><p>{services.length ? 'Try another search or filter.' : 'Add a live endpoint or create a lab service.'}</p></div>}
              <div className="mobile-hint">Swipe the service table to see all columns.</div><div className="panel-footer"><span>Showing {filtered.length} of {services.length} services</span><span>Availability = successful and degraded checks / total checks</span></div>
            </section>
            <section className="panel recent"><div className="panel-head"><div><h2>Recent incident activity</h2><p>Automatically detected and resolved by the monitoring engine.</p></div><button className="text-button" onClick={() => navigate('incidents')}>View incidents <ArrowRight size={16}/></button></div>{incidents.length ? <div className="incident-list">{incidents.slice(0, 3).map(i => <IncidentRow key={i._id} incident={i} mode={services.find(s => s._id === i.service)?.mode} onClick={() => inspect(i.service)}/>)}</div> : <div className="clean"><ShieldCheck size={23}/><div><strong>No incidents recorded</strong><p>Issues will appear here when a check detects a problem.</p></div></div>}</section>
          </>}
          {page === 'incidents' && <section className="panel"><div className="panel-head"><div><h2>Incident history</h2><p>Evidence-based diagnosis is a hypothesis, not a confirmed root cause.</p></div><div className="segmented">{['all','open','resolved'].map(s => <button key={s} className={incidentFilter === s ? 'active' : ''} onClick={() => setIncidentFilter(s)}>{s[0].toUpperCase() + s.slice(1)}</button>)}</div></div>{currentIncidents.length ? <div className="incident-list">{currentIncidents.map(i => <IncidentRow key={i._id} incident={i} mode={services.find(s => s._id === i.service)?.mode} onClick={() => inspect(i.service)} expanded/>)}</div> : <div className="empty"><ShieldCheck size={30}/><h3>No {incidentFilter === 'all' ? '' : incidentFilter + ' '}incidents</h3><p>Try the Scenario Lab to see how incidents are detected.</p></div>}</section>}
          {page === 'lab' && <>
            <div className="notice info"><Beaker size={21}/><div><strong>Simulation mode — isolated from real monitoring</strong><p>Lab observations are deterministic and stored in MongoDB. They never send real network requests. Select a failure, then select Healthy response to demonstrate recovery.</p></div></div>
            {labServices.length ? <div className="lab-grid">{labServices.map(s => <section className="panel lab-card" key={s._id}><div className="panel-head"><div><h2>{s.name}</h2><p>Simulated endpoint · {s.thresholdMs} ms threshold</p></div><Badge status={s.status}/></div><div className="scenario-grid">{SCENARIOS.map(([id, label, sub, state]) => <button disabled={!!busy} key={id} onClick={() => action(s._id, () => post('/services/' + s._id + '/scenario', { scenario: id }), 'Scenario recorded')} className={'scenario ' + (s.scenario === id && s.lastCheckedAt ? 'chosen' : '')}><span className={'scenario-icon ' + state}>{state === 'healthy' ? <CheckCircle2 size={18}/> : state === 'degraded' ? <Gauge size={18}/> : <AlertTriangle size={18}/>}</span><span><strong>{label}</strong><small>{sub}</small></span>{s.scenario === id && s.lastCheckedAt && <CheckCircle2 size={16} className="selected-check"/>}</button>)}</div>{s.lastDiagnosis && <Diagnosis diagnosis={s.lastDiagnosis} status={s.status}/>}<div className="lab-footer"><button className="text-button" onClick={() => inspect(s._id)}>View check history <ArrowRight size={17}/></button><small>{timeAgo(s.lastCheckedAt)}</small></div></section>)}</div> : <div className="panel empty lab-empty"><Beaker size={42}/><h3>Create a simulated service</h3><p>Test healthy, slow, outage, authentication, timeout and DNS responses without touching production infrastructure.</p><button className="primary" disabled={!!busy} onClick={createLab}><Plus size={18}/> Create lab service</button></div>}
          </>}
        </>}
        <footer>CloudPulse Incident Radar <span>·</span> MERN monitoring prototype</footer>
      </div>
    </main>
    {selected && <div className="overlay" onClick={() => setSelectedId(null)}><aside className="drawer" role="dialog" aria-modal="true" aria-label="Service details" onClick={e => e.stopPropagation()}>
      <div className="drawer-top"><div><span className="eyebrow">{selected.mode === 'lab' ? 'SIMULATED ENDPOINT' : 'LIVE ENDPOINT'}</span><h2>{selected.name}</h2><p>{selected.url}</p></div><button className="icon-button" aria-label="Close details" onClick={() => setSelectedId(null)}><X size={21}/></button></div>
      <div className="drawer-stats"><div><small>Current status</small><Badge status={selected.status}/></div><div><small>Response time</small><strong>{metric(selected.responseMs, ' ms')}</strong></div><div><small>24h availability</small><strong>{metric(selected.metrics?.uptime, '%')}</strong></div></div>
      <div className="drawer-buttons"><button className="primary" disabled={!!busy} onClick={() => run(selected._id)}><RefreshCw size={17} className={busy === selected._id ? 'spin' : ''}/> Run check</button><button className="secondary" onClick={() => setModal(selected)}><Pencil size={16}/> Edit</button><button className="icon-button danger" aria-label="Delete service" title="Delete service" disabled={!!busy} onClick={() => { if (window.confirm('Delete this service and its check and incident history?')) action('delete', async () => { await api('/services/' + selected._id, { method: 'DELETE' }); setSelectedId(null); }, 'Service deleted'); }}><Trash2 size={18}/></button></div>
      {selected.lastDiagnosis && <Diagnosis diagnosis={selected.lastDiagnosis} status={selected.status}/>}
      <section className="chart-panel"><h3>Response-time history</h3><p>Last 60 checks · time to response headers</p>{historyLoading ? <div className="empty"><RefreshCw size={20} className="spin"/></div> : historyError ? <p className="error-text">{historyError}</p> : <ResponseChart checks={checks} threshold={selected.thresholdMs}/>}</section>
      <section className="check-history"><h3>Check timeline</h3>{!checks.length && <p className="muted">Run a check to record the first observation.</p>}{checks.slice(0, 12).map(c => <div className="check-row" key={c._id}><span className={'timeline-dot ' + c.status}/><div><strong>{c.diagnosis.title}</strong><small>{formatTime(c.checkedAt)} {c.httpStatus ? ' · HTTP ' + c.httpStatus : ''}</small></div><span className="num">{metric(c.responseMs, ' ms')}</span></div>)}</section>
    </aside></div>}
    {modal && <ServiceModal initial={modal} onClose={() => setModal(null)} onSave={async body => { const result = modal._id ? await put('/services/' + modal._id, body) : await post('/services', body); setModal(null); await refresh(); setSelectedId(result._id); setToast(modal._id ? 'Service updated' : 'Service created. Run a check to begin.'); }}/>}
    {toast && <div className="toast" role="status"><CheckCircle2 size={18}/>{toast}<button className="icon-button" onClick={() => setToast('')} aria-label="Dismiss notification"><X size={16}/></button></div>}
  </div>;
}

function Metric({ icon: Icon, label, value, tint, detail }) {
  return <div className="metric"><span className={'metric-icon ' + tint}><Icon size={20}/></span><span className="metric-label">{label}</span><div className="metric-value">{value}</div><span className="metric-detail">{detail}</span></div>;
}
function Diagnosis({ diagnosis, status }) {
  return <div className={'diagnosis ' + status}><div className="diagnosis-title"><Zap size={18}/><strong>{diagnosis.title}</strong><span>RULE-BASED</span></div><p>{diagnosis.explanation}</p><div className="recommend"><ArrowRight size={15}/><span>{diagnosis.action}</span></div></div>;
}
function IncidentRow({ incident: i, mode, expanded, onClick }) {
  return <div className="incident-row"><span className={'incident-icon ' + (i.status === 'resolved' ? 'healthy' : i.severity === 'critical' ? 'down' : 'degraded')}>{i.status === 'resolved' ? <CheckCircle2 size={21}/> : <AlertTriangle size={21}/>}</span><div className="incident-body"><button className="incident-title" onClick={onClick}>{i.initialDiagnosis.title} <span>·</span> {i.serviceName}</button><div className="incident-meta"><Badge status={i.status === 'resolved' ? 'healthy' : i.severity === 'critical' ? 'down' : 'degraded'} text={i.status === 'resolved' ? 'Resolved' : i.severity}/>{mode && <span>{mode === "lab" ? "Lab simulation" : "Live endpoint"}</span>}<span>Started {formatTime(i.startedAt)}</span>{i.resolvedAt && <span>Recovered {formatTime(i.resolvedAt)}</span>}<span>{i.observationCount || 1} failing check(s) · {duration(i)} duration</span></div>{expanded && <><p>{i.latestDiagnosis.code !== i.initialDiagnosis.code && <strong>Latest symptom: {i.latestDiagnosis.title}. </strong>}{i.latestDiagnosis.explanation}</p><div className="incident-action"><ArrowRight size={15}/> {i.latestDiagnosis.action}</div></>}</div><button className="icon-button" title="Service details" aria-label="Open service details" onClick={onClick}><ChevronRight size={18}/></button></div>;
}
function ResponseChart({ checks, threshold }) {
  const reversed = [...checks].reverse();
  if (!reversed.some(c => c.responseMs != null)) return <div className="empty chart-empty"><Activity size={25}/><p>No measured response times yet.</p></div>;
  const peak = Math.max(threshold, ...reversed.map(c => c.responseMs || 0), 1);
  const step = peak > 1000 ? 1000 : 200;
  const max = Math.ceil(peak * 1.12 / step) * step;
  const W = 410, H = 150, x = i => 45 + 353 * i / Math.max(reversed.length - 1, 1), y = v => 12 + (max - v) / max * 111;
  const segments = [];
  let current = [];
  reversed.forEach((c, i) => { if (c.responseMs == null) { if (current.length) segments.push(current); current = []; } else current.push([x(i), y(c.responseMs), c]); });
  if (current.length) segments.push(current);
  return <svg className="chart" viewBox={'0 0 ' + W + ' ' + H} role="img" aria-label="Response-time chart with threshold and gaps for failed checks"><line x1="45" x2="398" y1="123" y2="123" stroke="#334155"/>{[0, .5, 1].map(f => <g key={f}><line x1="45" x2="398" y1={y(max*f)} y2={y(max*f)} stroke="#293446" strokeDasharray="3 4"/><text x="38" y={y(max*f)+4} textAnchor="end" fill="#94a3b8" fontSize="10">{Math.round(max*f)}</text></g>)}<line x1="45" x2="398" y1={y(threshold)} y2={y(threshold)} stroke="#f6b84b" strokeDasharray="5 5"/>{segments.map((s,i) => <g key={i}><polyline points={s.map(p => p[0]+','+p[1]).join(' ')} fill="none" stroke="#71e4c5" strokeWidth="2"/>{s.map(([px,py,c]) => <circle key={c._id} cx={px} cy={py} r="3" fill={c.status === 'down' ? '#fb7185' : c.status === 'degraded' ? '#f6b84b' : '#71e4c5'}><title>{c.responseMs} ms, {c.status}</title></circle>)}</g>)}<text x="45" y="143" fill="#94a3b8" fontSize="10">Oldest</text><text x="221" y="143" fill="#f6b84b" fontSize="10" textAnchor="middle">— Threshold {threshold} ms</text><text x="398" y="143" textAnchor="end" fill="#94a3b8" fontSize="10">Latest</text></svg>;
}
function ServiceModal({ initial, onClose, onSave }) {
  const [name, setName] = useState(initial.name || '');
  const [url, setUrl] = useState(initial.mode === 'live' ? initial.url || '' : '');
  const [threshold, setThreshold] = useState(initial.thresholdMs || 800);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const mode = initial.mode;
  useEffect(() => {
    const listener = e => { if (e.key === 'Escape' && !saving) onClose(); };
    window.addEventListener('keydown', listener); return () => window.removeEventListener('keydown', listener);
  }, [onClose, saving]);
  return <div className="overlay modal-overlay" onClick={() => !saving && onClose()}><div className="modal" role="dialog" aria-modal="true" aria-label={initial._id ? 'Edit service' : 'Add service'} onClick={e => e.stopPropagation()}><div className="modal-top"><div><h2>{initial._id ? 'Edit service' : 'Add a live service'}</h2><p>Configure a monitored endpoint.</p></div><button className="icon-button" onClick={onClose} disabled={saving} aria-label="Close"><X size={20}/></button></div><form onSubmit={async e => { e.preventDefault(); setSaving(true); setError(''); try { await onSave({ name, url, mode, thresholdMs: Number(threshold) }); } catch (err) { setError(err.message); } finally { setSaving(false); } }}>
    <label>Service name<input autoFocus required maxLength={60} placeholder="e.g. Public API" value={name} onChange={e => setName(e.target.value)}/></label>
    {mode === 'live' && <label>Public health endpoint<input required readOnly={!!initial._id} type="url" placeholder="https://your-domain.com/health" value={url} onChange={e => setUrl(e.target.value)}/><small>HTTP(S), public hostname, standard ports only. URL is fixed after creation to preserve history.</small></label>}
    <label>Latency threshold (ms)<input required type="number" min="100" max="5000" step="1" value={threshold} onChange={e => setThreshold(e.target.value)}/></label>
    {error && <div className="notice error" role="alert">{error}</div>}<div className="modal-actions"><button type="button" className="secondary" onClick={onClose} disabled={saving}>Cancel</button><button className="primary" type="submit" disabled={saving}>{saving ? 'Saving…' : initial._id ? 'Save changes' : 'Add service'}</button></div></form></div></div>;
}
createRoot(document.getElementById('root')).render(<App/>);
