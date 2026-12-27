
import React, { useState } from 'react';
import { X, LogIn, UserPlus } from 'lucide-react';

import { API_URL } from './api.js';

export default function AuthModal({ mode, onClose, onSuccess }) {
  const [tab, setTab] = useState(mode || 'login');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('customer');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const endpoint = tab === 'register' ? 'register' : 'login';

      const body = tab === 'register'
        ? { name, email, phone, password, role }
        : { email, password };

      const res = await fetch(`${API_URL}/auth/${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || 'Authentication failed');
      }

      if (tab === 'register') {
        setTab('login');
        setError('Account created! Please log in.');
        setPassword('');
        return;
      }

      localStorage.setItem('gharjod_token', data.token);
      localStorage.setItem('gharjod_user', JSON.stringify(data.user));
      onSuccess(data.user);

    } catch (err) {
      setError(err.message || 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="overlay" onClick={onClose}>
      <div
        className="formModal authModal"
        onClick={e => e.stopPropagation()}
      >
        <button className="close" onClick={onClose}>
          <X />
        </button>

        <div className="authIcon">
          {tab === 'login' ? <LogIn /> : <UserPlus />}
        </div>

        <div className="eyebrow">GHARJOD ACCOUNT</div>

        <h2>
          {tab === 'login' ? 'Welcome back' : 'Create account'}
        </h2>

        <p className="formIntro">
          {tab === 'login'
            ? 'Log in to manage your account.'
            : 'Join GharJod as a Customer or Property Agent.'}
        </p>

        <div className="authTabs">
          <button
            type="button"
            className={tab === 'login' ? 'active' : ''}
            onClick={() => {
              setTab('login');
              setError('');
            }}
          >
            Login
          </button>

          <button
            type="button"
            className={tab === 'register' ? 'active' : ''}
            onClick={() => {
              setTab('register');
              setError('');
            }}
          >
            Register
          </button>
        </div>

        <form className="listingForm" onSubmit={submit}>
          {tab === 'register' && (
            <>
              <label>
                Full name
                <input
                  value={name}
                  onChange={e => setName(e.target.value)}
                  required
                  maxLength={120}
                  placeholder="Your name"
                />
              </label>

              <label>
                Phone
                <input
                  value={phone}
                  onChange={e => setPhone(e.target.value)}
                  type="tel"
                  placeholder="Mobile number"
                />
              </label>

              <label>
                Register as
                <select
                  value={role}
                  onChange={e => setRole(e.target.value)}
                  required
                >
                  <option value="customer">Customer</option>
                  <option value="agent">Property Agent</option>
                </select>
              </label>
            </>
          )}

          <label>
            Email
            <input
              value={email}
              onChange={e => setEmail(e.target.value)}
              type="email"
              required
              placeholder="you@example.com"
            />
          </label>

          <label>
            Password
            <input
              value={password}
              onChange={e => setPassword(e.target.value)}
              type="password"
              minLength={8}
              required
              placeholder="Minimum 8 characters"
            />
          </label>

          {tab === 'login' && (
            <button type="button" className="linkBtn" onClick={() => { onClose(); window.dispatchEvent(new Event('gj-forgot')); }}>
              Forgot password?
            </button>
          )}
          {tab === 'register' && (
            <p className="formIntro">By creating an account you agree to our <a href="/terms.html" target="_blank">Terms</a> and <a href="/privacy.html" target="_blank">Privacy Policy</a>.</p>
          )}
          {error && (
            <div className="authError">
              {error}
            </div>
          )}

          <button
            className="sellBtn submitBtn"
            type="submit"
            disabled={loading}
          >
            {loading
              ? 'Please wait...'
              : tab === 'login'
                ? 'Login'
                : 'Create account'}
          </button>
        </form>
      </div>
    </div>
  );
}
