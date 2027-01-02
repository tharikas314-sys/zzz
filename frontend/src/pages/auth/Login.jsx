import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { Field, Message } from '../../components/ui.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useAction } from '../../hooks/useApi.js';

const demoAccounts = ['priya', 'arjun', 'meena', 'karthik', 'fatima', 'roads', 'waste', 'water', 'lights', 'admin'];

export default function Login() {
  const { login } = useAuth();
  const { register, handleSubmit, setValue, formState: { errors } } = useForm();
  const { busy, message, run } = useAction();

  return (
    <div className="card">
      <h1 className="mb-3">Sign in</h1>
      <form onSubmit={handleSubmit(({ email, password }) => run(() => login(email, password)))} noValidate>
        <Field label="Email" error={errors.email}>
          <input className="input" type="email" autoComplete="username" {...register('email', { required: 'Enter your email.' })} />
        </Field>
        <Field label="Password" error={errors.password}>
          <input className="input" type="password" autoComplete="current-password" {...register('password', { required: 'Enter your password.' })} />
        </Field>
        <Message message={message} />
        <button className="btn w-full" disabled={busy}>Sign in</button>
      </form>
      <p className="mt-3 text-sm">New citizen? <Link className="inline-block py-3" to="/register">Create an account</Link></p>
      <details className="mt-2 border-t border-line pt-2 text-sm">
        <summary className="min-h-11 cursor-pointer py-3 font-bold">Demonstration accounts</summary>
        <p className="mb-2 text-muted">For demonstration only. Password: demo1234</p>
        <div className="grid grid-cols-2 gap-2">
          {demoAccounts.map((name) => (
            <button key={name} type="button" className="btn-outline" onClick={() => { setValue('email', `${name}@civicloop.demo`); setValue('password', 'demo1234'); }}>
              {name}
            </button>
          ))}
        </div>
      </details>
    </div>
  );
}
