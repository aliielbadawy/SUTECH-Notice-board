import { useRef, useState } from 'react';
import { AlertCircle, BellRing, Eye, EyeOff, Info, Lock, LogIn, Mail, Megaphone, ShieldCheck } from 'lucide-react';
import Logo from '../components/brand/Logo';
import Button from '../components/ui/Button';
import { useAuth } from '../context/AuthContext';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { FACULTY_NAME, UNIVERSITY_NAME } from '../utils/constants';
import { validateLogin } from '../utils/validation';

const FEATURES = [
  { icon: Megaphone, title: 'Official course announcements', text: 'Every notice from your instructors in one place.' },
  { icon: BellRing, title: 'Priority alerts', text: 'Important and urgent notices stand out instantly.' },
  { icon: ShieldCheck, title: 'Secure access', text: 'Role-based access for students and instructors.' },
];

export default function LoginPage() {
  useDocumentTitle('Sign in');
  const { login, notice, clearNotice } = useAuth();

  const [values, setValues] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const emailRef = useRef(null);
  const passwordRef = useRef(null);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setValues((v) => ({ ...v, [name]: value }));
    if (errors[name]) setErrors((e) => ({ ...e, [name]: undefined }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const validation = validateLogin(values);
    setErrors(validation);
    if (validation.email) return emailRef.current?.focus();
    if (validation.password) return passwordRef.current?.focus();

    setSubmitting(true);
    setFormError(null);
    clearNotice();
    try {
      // On success the PublicOnlyRoute guard redirects to the role's dashboard.
      await login(values.email.trim(), values.password);
    } catch (err) {
      if (err.status === 401) setFormError('The email or password you entered is incorrect.');
      else if (err.status === 400 && err.details) setErrors(err.details);
      else setFormError(err.message);
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <section className="auth-hero" aria-label={`${UNIVERSITY_NAME} Course Notice Board`}>
        <Logo tone="light" size="lg" />

        <div className="auth-hero__body">
          <p className="eyebrow eyebrow--light">{FACULTY_NAME}</p>
          <h1 className="auth-hero__title">
            Course <em>Notice Board</em>
          </h1>
          <p className="auth-hero__lead">
            Course announcements from your instructors, published in one clear, organised place that's always up to date.
          </p>
          <ul className="feature-list">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <li key={title}>
                <span className="feature-list__icon" aria-hidden="true">
                  <Icon size={19} />
                </span>
                <span>
                  <strong>{title}</strong>
                  <span>{text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <p className="auth-hero__footer">
          © {new Date().getFullYear()} {UNIVERSITY_NAME} · {FACULTY_NAME}
        </p>
      </section>

      <section className="auth-panel">
        <div className="auth-panel__inner">
          <div className="auth-panel__mobile-brand">
            <Logo tone="light" size="md" showTitle />
          </div>

          <div className="auth-card">
            <h2 className="auth-card__title">Sign in</h2>
            <p className="auth-card__subtitle">Use your {UNIVERSITY_NAME} account to access the notice board.</p>

            {notice && (
              <div className="alert alert--info" role="status">
                <Info size={18} aria-hidden="true" />
                <span>{notice}</span>
              </div>
            )}
            {formError && (
              <div className="alert alert--error" role="alert">
                <AlertCircle size={18} aria-hidden="true" />
                <span>{formError}</span>
              </div>
            )}

            <form className="auth-form" onSubmit={handleSubmit} noValidate>
              <div className="field">
                <label className="field__label" htmlFor="login-email">
                  Email address
                </label>
                <div className="input-group">
                  <Mail className="input-group__icon" size={18} aria-hidden="true" />
                  <input
                    ref={emailRef}
                    id="login-email"
                    name="email"
                    type="email"
                    className="input input--with-icon input--lg"
                    autoComplete="username"
                    inputMode="email"
                    placeholder="name@example.com"
                    value={values.email}
                    onChange={handleChange}
                    aria-invalid={errors.email ? true : undefined}
                    aria-describedby={errors.email ? 'login-email-error' : undefined}
                    disabled={submitting}
                  />
                </div>
                {errors.email && (
                  <p id="login-email-error" className="field__error">
                    <AlertCircle size={14} aria-hidden="true" />
                    {errors.email}
                  </p>
                )}
              </div>

              <div className="field">
                <label className="field__label" htmlFor="login-password">
                  Password
                </label>
                <div className="input-group">
                  <Lock className="input-group__icon" size={18} aria-hidden="true" />
                  <input
                    ref={passwordRef}
                    id="login-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    className="input input--with-icon input--with-action input--lg"
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    value={values.password}
                    onChange={handleChange}
                    aria-invalid={errors.password ? true : undefined}
                    aria-describedby={errors.password ? 'login-password-error' : undefined}
                    disabled={submitting}
                  />
                  <button
                    type="button"
                    className="icon-btn input-group__action"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                    aria-controls="login-password"
                  >
                    {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                  </button>
                </div>
                {errors.password && (
                  <p id="login-password-error" className="field__error">
                    <AlertCircle size={14} aria-hidden="true" />
                    {errors.password}
                  </p>
                )}
              </div>

              <Button type="submit" size="lg" block loading={submitting} icon={LogIn}>
                {submitting ? 'Signing in…' : 'Sign in'}
              </Button>
            </form>

            <p className="auth-card__footnote">
              <ShieldCheck size={16} aria-hidden="true" />
              Accounts are issued by the faculty. Public registration is not available.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
