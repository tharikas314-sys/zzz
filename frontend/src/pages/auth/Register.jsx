import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { Field, Message } from '../../components/ui.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useAction } from '../../hooks/useApi.js';

export default function Register() {
  const auth = useAuth();
  const { register, handleSubmit, formState: { errors } } = useForm();
  const { busy, message, run } = useAction();

  return (
    <div className="card">
      <h1 className="mb-3">Citizen registration</h1>
      <form noValidate onSubmit={handleSubmit((values) => run(() => auth.register(values)))}>
        <Field label="Full name" error={errors.name}>
          <input className="input" autoComplete="name" {...register('name', { validate: (v) => v.trim().length >= 2 || 'Enter your name.' })} />
        </Field>
        <Field label="Mobile number" error={errors.phone}>
          <input className="input" type="tel" inputMode="numeric" maxLength={10} autoComplete="tel-national" {...register('phone', { required: 'Enter your mobile number.', pattern: { value: /^\d{10}$/, message: 'Enter a 10-digit mobile number.' } })} />
        </Field>
        <Field label="Email" error={errors.email}>
          <input className="input" type="email" autoComplete="email" {...register('email', { required: 'Enter your email.', pattern: { value: /^\S+@\S+\.\S+$/, message: 'Enter a valid email.' } })} />
        </Field>
        <Field label="Password" error={errors.password} hint="At least 8 characters">
          <input className="input" type="password" autoComplete="new-password" {...register('password', { required: 'Choose a password.', minLength: { value: 8, message: 'Use at least 8 characters.' } })} />
        </Field>
        <Message message={message} />
        <button className="btn w-full" disabled={busy}>Create account</button>
      </form>
      <p className="mt-3 text-sm">Already registered? <Link className="inline-block py-3" to="/login">Sign in</Link></p>
    </div>
  );
}
