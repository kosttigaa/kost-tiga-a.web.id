import { useState } from 'react';
import { User, Lock, Eye, EyeOff } from 'lucide-react';
import Logo3A from '../common/Logo3A';

export default function LoginView({
  username,
  setUsername,
  password,
  setPassword,
  loginError,
  isLoggingIn,
  onSubmit,
}) {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <main className="min-h-screen min-h-dvh flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-white rounded-3xl shadow-[0_16px_40px_rgba(36,45,41,0.08)] border border-slate-200 p-5 sm:p-8">
        <div className="text-center mb-6">
          <Logo3A size="xl" className="mb-3" />
          <h1 className="text-2xl font-black text-slate-900 font-heading tracking-tight">Kost Tiga A</h1>
          <p className="text-xs text-slate-500 mt-1">Masuk ke Panel Pengelola Kost</p>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label htmlFor="login-username" className="text-xs font-semibold text-slate-600 block mb-1">Username</label>
            <div className="relative">
              <User aria-hidden="true" className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                id="login-username"
                name="username"
                required
                autoFocus
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="next"
                placeholder="admin / penjaga"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#354c3f] bg-white text-slate-900"
              />
            </div>
          </div>

          <div>
            <label htmlFor="login-password" className="text-xs font-semibold text-slate-600 block mb-1">Kata Sandi</label>
            <div className="relative">
              <Lock aria-hidden="true" className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                id="login-password"
                name="password"
                required
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                enterKeyHint="done"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-9 pr-11 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#354c3f] bg-white text-slate-900"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                aria-pressed={showPassword}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1.5 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                {showPassword ? <EyeOff aria-hidden="true" className="w-4 h-4" /> : <Eye aria-hidden="true" className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {loginError && (
            <p role="alert" className="text-xs text-rose-600 font-medium bg-rose-50 p-2.5 rounded-lg border border-rose-100">
              {loginError}
            </p>
          )}

          <button
            type="submit"
            disabled={isLoggingIn}
            className="w-full py-2.5 bg-[#354c3f] hover:bg-[#1f3028] disabled:opacity-50 text-white font-bold rounded-xl text-sm shadow transition cursor-pointer"
          >
            {isLoggingIn ? 'Memeriksa…' : 'Masuk Dashboard'}
          </button>
        </form>

        <p className="mt-6 text-center text-[11px] text-slate-400">
          Terakhir diperbarui {import.meta.env.VITE_BUILD_TIME} WIB
        </p>
      </div>
    </main>
  );
}
