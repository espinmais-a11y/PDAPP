import React, { useState } from 'react';
import { supabase } from '../lib/supabase';
import { useNavigate } from 'react-router-dom';
import { Forklift, Loader2, Sun, Moon } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

export function Auth() {
  const { theme, toggleTheme } = useTheme();
  const [isLogin, setIsLogin] = useState(true);
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [imageError, setImageError] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const emailNormalized = email.trim().toLowerCase();
      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({ email: emailNormalized, password });
        if (error) throw error;
      } else {
        const { error } = await supabase.auth.signUp({
          email: emailNormalized,
          password,
          options: {
            data: {
              full_name: fullName,
              role: 'Employee',
            }
          }
        });
        if (error) throw error;
      }
      navigate('/');
    } catch (err: any) {
      console.error('[Auth] Error:', err);
      let userFriendyMessage = 'Ocorreu um erro na autenticação.';
      
      const errorCode = String(err?.code || '').toLowerCase();
      const errorMessage = String(err?.message || '').toLowerCase();
      const errorFull = String(err || '').toLowerCase();
      
      const isInvalidCredential = 
        errorCode.includes('invalid-credential') || 
        errorMessage.includes('invalid-credential') || 
        errorFull.includes('invalid-credential') ||
        errorMessage.includes('invalid credentials') ||
        errorMessage.includes('invalid login credentials') ||
        errorCode.includes('wrong-password') ||
        errorCode.includes('user-not-found') ||
        errorFull.includes('wrong-password') ||
        errorFull.includes('user-not-found');

      const isEmailAlreadyInUse = 
        errorCode.includes('email-already-in-use') || 
        errorMessage.includes('user already registered') || 
        errorMessage.includes('email already in use') ||
        errorFull.includes('email-already-in-use') ||
        errorFull.includes('user already registered');

      const isWeakPassword = 
        errorCode.includes('weak-password') || 
        errorMessage.includes('password should be at least 6 characters') ||
        errorFull.includes('weak-password') ||
        errorFull.includes('password should be');

      const isInvalidEmail = 
        errorCode.includes('invalid-email') || 
        errorMessage.includes('invalid-email') ||
        errorFull.includes('invalid-email');

      if (isInvalidCredential) {
        userFriendyMessage = 'E-mail ou senha incorretos, ou usuário ainda não cadastrado. Se for o seu primeiro acesso, clique em "NÃO POSSUI CONTA? CADASTRE-SE" abaixo para criar sua conta.';
      } else if (isEmailAlreadyInUse) {
        userFriendyMessage = 'Este e-mail já está cadastrado no sistema. Tente fazer login ou redefinir sua senha.';
      } else if (isWeakPassword) {
        userFriendyMessage = 'A senha deve conter no mínimo 6 caracteres.';
      } else if (isInvalidEmail) {
        userFriendyMessage = 'O formato do e-mail inserido é inválido.';
      } else if (errorMessage.includes('email not confirmed') || errorFull.includes('email not confirmed')) {
        userFriendyMessage = 'Por favor, confirme seu e-mail antes de acessar.';
      } else {
        userFriendyMessage = `${err.message || 'Erro desconhecido na autenticação.'}`;
      }

      setError(userFriendyMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f4f5f2] dark:bg-[#121414] flex items-center justify-center p-6 relative transition-colors">
      <button
        type="button"
        onClick={toggleTheme}
        className="absolute top-5 right-5 flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#d4d8cd] dark:border-[#444932] bg-white dark:bg-[#1e2020] text-[#141714] dark:text-[#caf300] hover:border-[#4d6600] dark:hover:border-[#caf300] transition-colors text-[10px] font-bold font-['JetBrains_Mono'] uppercase tracking-wider shadow-sm"
        title={theme === 'dark' ? 'Mudar para Modo Claro' : 'Mudar para Modo Escuro'}
      >
        {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
        <span>{theme === 'dark' ? 'Modo Claro' : 'Modo Escuro'}</span>
      </button>

      <div className="w-full max-w-md bg-white dark:bg-[#1e2020] border border-[#d4d8cd] dark:border-[#444932] shadow-2xl relative overflow-hidden rounded-3xl">
        <div className="absolute top-0 left-0 w-full h-1.5 bg-safety-stripe" />
        
        <div className="p-8">
          <div className="flex flex-col items-center mb-8">
            <div className="w-24 h-24 bg-[#121414] border border-[#444932] dark:border-[#caf300]/20 flex items-center justify-center rounded-2xl mb-4 shadow-[0_0_20px_rgba(202,243,0,0.12)] overflow-hidden">
               {imageError ? (
                 <Forklift size={48} className="text-[#caf300] drop-shadow-[0_0_8px_rgba(202,243,0,0.4)]" />
               ) : (
                 <img
                   src="https://lh3.googleusercontent.com/d/1uJWxuainApdp50CyOL6UyTmkudQ76pCE"
                   alt="Logo"
                   onError={() => setImageError(true)}
                   className="w-full h-full object-contain p-2 drop-shadow-[0_0_8px_rgba(202,243,0,0.4)]"
                   referrerPolicy="no-referrer"
                 />
               )}
            </div>
            <h1 className="text-3xl font-black text-[#141714] dark:text-white tracking-tighter italic">PD EMPILHADEIRAS</h1>
            <p className="text-[#4a5142] dark:text-[#c5c9ac] font-['JetBrains_Mono'] text-[10px] tracking-widest uppercase mt-2 text-center">
              Locação e Manutenção
            </p>
          </div>

          <form onSubmit={handleAuth} className="space-y-4">
            {!isLogin && (
              <>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-[#6b7361] dark:text-[#8f9378] tracking-widest uppercase">NOME COMPLETO</label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value.toUpperCase())}
                    className="w-full bg-[#f8f9f7] dark:bg-[#0c0f0f] border border-[#d4d8cd] dark:border-[#444932] p-3 text-[#141714] dark:text-white focus:border-[#4d6600] dark:focus:border-[#caf300] outline-none transition-all placeholder:text-[#8d9483] dark:placeholder:text-[#555a47] rounded-xl uppercase"
                    placeholder="EX: ROBERTO ALENCAR"
                  />
                </div>
              </>
            )}

            <div className="space-y-1">
              <label className="text-[10px] font-bold text-[#6b7361] dark:text-[#8f9378] tracking-widest uppercase">EMAIL CORPORATIVO</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value.toLowerCase())}
                className="w-full bg-[#f8f9f7] dark:bg-[#0c0f0f] border border-[#d4d8cd] dark:border-[#444932] p-3 text-[#141714] dark:text-white focus:border-[#4d6600] dark:focus:border-[#caf300] outline-none transition-all placeholder:text-[#8d9483] dark:placeholder:text-[#555a47] rounded-xl lowercase"
                placeholder="email@empresa.com"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-bold text-[#6b7361] dark:text-[#8f9378] tracking-widest uppercase">SENHA DE ACESSO</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-[#f8f9f7] dark:bg-[#0c0f0f] border border-[#d4d8cd] dark:border-[#444932] p-3 text-[#141714] dark:text-white focus:border-[#4d6600] dark:focus:border-[#caf300] outline-none transition-all placeholder:text-[#8d9483] dark:placeholder:text-[#555a47] rounded-xl"
                placeholder="********"
              />
            </div>

            {error && (
              <p className="text-red-700 dark:text-[#ffb4ab] text-[10px] font-bold tracking-tight uppercase bg-red-50 dark:bg-[#93000a]/20 p-2.5 border-l-2 border-red-600 dark:border-[#ffb4ab] rounded-r-lg">
                ERRO: {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#caf300] text-[#121414] font-bold py-4 hover:brightness-105 active:scale-[0.98] transition-all flex items-center justify-center gap-2 group rounded-xl shadow-sm"
            >
              {loading ? (
                <Loader2 className="animate-spin" size={18} />
              ) : (
                <span className="tracking-[0.2em] uppercase font-['JetBrains_Mono']">
                  {isLogin ? 'ENTRAR NO SISTEMA' : 'SOLICITAR ACESSO'}
                </span>
              )}
            </button>
          </form>

          <div className="mt-6 text-center">
            <button
              onClick={() => setIsLogin(!isLogin)}
              className="text-[#4a5142] dark:text-[#c5c9ac] text-[10px] font-bold tracking-widest uppercase hover:text-[#4d6600] dark:hover:text-[#caf300] transition-all"
            >
              {isLogin ? 'NÃO POSSUI CONTA? CADASTRE-SE' : 'JÁ POSSUI CONTA? ENTRAR'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// forced sync
