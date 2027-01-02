import { useState } from 'react';
import { Field, Loadable, Message, PageHeader, Section } from '../../components/ui.jsx';
import { useAction, useApi } from '../../hooks/useApi.js';
import { api } from '../../services/api.js';

function GeneralForm({ settings, run, busy }) {
  const [form, setForm] = useState(settings);
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  return (
    <Section title="General">
      <form className="max-w-md" onSubmit={(e) => { e.preventDefault(); run(() => api.saveSettings(form), 'Settings saved.'); }}>
        <Field label="Duplicate detection radius (metres)" hint="10 to 1000">
          <input className="input" type="number" min="10" max="1000" required value={form.duplicateRadius} onChange={set('duplicateRadius')} />
        </Field>
        <Field label="Unaccepted assignment threshold (hours)">
          <input className="input" type="number" min="1" max="720" required value={form.unacceptedHours} onChange={set('unacceptedHours')} />
        </Field>
        <button className="btn" disabled={busy}>Save settings</button>
      </form>
    </Section>
  );
}

function CategoryForm({ category, departments, run, busy }) {
  const [primary, setPrimary] = useState(category.departmentIds[0] || '');
  const [extra, setExtra] = useState(category.departmentIds[1] || '');
  const [days, setDays] = useState(category.deadlineDays);
  const save = (e) => {
    e.preventDefault();
    const departmentIds = [...new Set([primary, extra].filter(Boolean))];
    run(() => api.saveCategory(category.id, { departmentIds, deadlineDays: days }), `${category.name} saved.`);
  };
  const select = (label, value, onChange) => (
    <Field label={label}>
      <select className="input" value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">None</option>
        {departments.map((d) => <option key={d.id} value={d.id}>{d.name}{d.active ? '' : ' (inactive)'}</option>)}
      </select>
    </Field>
  );
  return (
    <form onSubmit={save} className="mb-3 border-b border-line pb-3">
      <h3 className="mb-2">{category.name}</h3>
      <div className="grid gap-x-3 md:grid-cols-4">
        {select('Primary department', primary, setPrimary)}
        {select('Backup department', extra, setExtra)}
        <Field label="Deadline (days)">
          <input className="input" type="number" min="1" max="90" required value={days} onChange={(e) => setDays(e.target.value)} />
        </Field>
        <button className="btn-outline self-center" disabled={busy}>Save</button>
      </div>
    </form>
  );
}

export default function Settings() {
  const state = useApi(() => Promise.all([api.getSettings(), api.categories(), api.departments()]));
  const { busy, message, run } = useAction();
  return (
    <>
      <PageHeader title="Settings" crumbs={[['Overview', '/admin']]} onRefresh={state.reload} />
      <div className="sticky top-16 z-10"><Message message={message} /></div>
      <Loadable state={state}>
        {([settings, categories, departments]) => (
          <>
            <GeneralForm settings={settings} run={run} busy={busy} />
            <Section title="Category routing and deadlines">
              <p className="mb-3 text-sm text-muted">Deadline changes apply to new complaints only.</p>
              {categories.map((k) => <CategoryForm key={k.id} category={k} departments={departments} run={run} busy={busy} />)}
            </Section>
          </>
        )}
      </Loadable>
    </>
  );
}
