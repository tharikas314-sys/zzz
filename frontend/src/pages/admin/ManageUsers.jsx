import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Field, Loadable, Message, PageHeader, Section, Table } from '../../components/ui.jsx';
import { useAction, useApi } from '../../hooks/useApi.js';
import { api } from '../../services/api.js';

export default function ManageUsers() {
  const state = useApi(() => Promise.all([api.listUsers(), api.departments()]));
  const [text, setText] = useState('');
  const [role, setRole] = useState('');
  const { register, handleSubmit, reset, formState: { errors } } = useForm();
  const { busy, message, run } = useAction();

  const create = async (values) => {
    if (await run(() => api.createDepartmentUser(values), 'Department account created.')) reset();
  };

  return (
    <>
      <PageHeader title="Manage users" crumbs={[['Overview', '/admin']]} onRefresh={state.reload} />
      <Message message={message} />
      <Loadable state={state}>
        {([users, departments]) => (
          <>
            <Section title="Create a department account">
              <form noValidate onSubmit={handleSubmit(create)} className="grid gap-x-4 sm:grid-cols-2">
                <Field label="Name" error={errors.name}><input className="input" {...register('name', { required: 'Enter a name.' })} /></Field>
                <Field label="Email" error={errors.email}>
                  <input className="input" type="email" {...register('email', { required: 'Enter an email.', pattern: { value: /^\S+@\S+\.\S+$/, message: 'Enter a valid email.' } })} />
                </Field>
                <Field label="Temporary password" error={errors.password}>
                  <input className="input" type="password" autoComplete="new-password" {...register('password', { required: 'Set a password.', minLength: { value: 8, message: 'At least 8 characters.' } })} />
                </Field>
                <Field label="Department" error={errors.departmentId}>
                  <select className="input" {...register('departmentId', { required: 'Choose a department.' })}>
                    <option value="">Select</option>
                    {departments.filter((d) => d.active).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </Field>
                <div><button className="btn" disabled={busy}>Create account</button></div>
              </form>
            </Section>
            <div className="mb-3 grid gap-3 sm:grid-cols-2">
              <input className="input" type="search" aria-label="Search users" placeholder="Search name or email" value={text} onChange={(e) => setText(e.target.value)} />
              <select className="input" aria-label="Filter by role" value={role} onChange={(e) => setRole(e.target.value)}>
                <option value="">All roles</option>
                <option value="citizen">Citizen</option>
                <option value="department">Department</option>
                <option value="admin">Administrator</option>
              </select>
            </div>
            <Table
              rows={users.filter((u) => `${u.name} ${u.email}`.toLowerCase().includes(text.toLowerCase()) && (!role || u.role === role))}
              columns={[
                ['Name', (u) => u.name],
                ['Email', (u) => u.email],
                ['Role', (u) => u.role],
                ['Department', (u) => u.department || '—'],
                ['State', (u) => (u.active ? 'Active' : 'Deactivated')],
                ['Actions', (u) => u.role !== 'admin' && (
                  <button type="button" className="btn-outline" onClick={() => run(() => api.setUserActive(u.id, !u.active), 'Account updated.')}>
                    {u.active ? 'Deactivate' : 'Activate'}
                  </button>
                )],
              ]}
            />
          </>
        )}
      </Loadable>
    </>
  );
}
