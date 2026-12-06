import React from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { Clock, ShieldAlert, LogOut, Sun, Moon } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export function WaitingApproval() {
  const { profile, signOut } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await signOut();
    navigate('/auth');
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

      <div className="w-full max-w-md bg-white dark:bg-[#1e2020] border border-[#d4d8cd] dark:border-[#444932] p-10 text-center shadow-2xl rounded-3xl">
        <div className="w-20 h-20 bg-[#caf300]/20 dark:bg-[#caf300]/10 border border-[#a8ca00] dark:border-[#caf300]/30 flex items-center justify-center rounded-full mx-auto mb-8 animate-pulse text-[#4d6600] dark:text-[#caf300]">
          <Clock size={40} />
        </div>
        
        <h1 className="text-2xl font-black text-[#141714] dark:text-white italic tracking-tighter mb-4">MÓDULO DE SEGURANÇA</h1>
        
        <div className="bg-[#f8f9f7] dark:bg-[#0c0f0f] border border-[#d4d8cd] dark:border-[#444932] p-6 mb-8 text-left space-y-4 rounded-2xl">
           <div className="flex items-center gap-3 text-red-600 dark:text-[#ffb4ab]">
              <ShieldAlert size={20} />
              <span className="text-[10px] font-bold tracking-widest uppercase">Acesso Bloqueado</span>
           </div>
           
           <p className="text-[#141714] dark:text-[#e2e2e2] text-sm font-['IBM_Plex_Sans'] leading-relaxed">
             Olá, <span className="font-bold text-[#4d6600] dark:text-[#caf300]">{profile?.full_name}</span>. 
             Sua conta foi registrada com sucesso, mas para garantir a integridade do sistema, 
             seu acesso aguarda a <strong className="font-bold">aprovação manual do administrador</strong>.
           </p>
           
           <div className="pt-4 border-t border-[#d4d8cd] dark:border-[#444932]">
              <p className="text-[10px] text-[#4a5142] dark:text-[#c5c9ac] uppercase font-bold tracking-widest">
                Status Atual: <span className="text-[#4d6600] dark:text-[#caf300]">PENDENTE DE VALIDAÇÃO</span>
              </p>
           </div>
        </div>

        <button
          onClick={handleSignOut}
          className="flex items-center justify-center gap-2 w-full border border-[#d4d8cd] dark:border-[#444932] p-4 text-[#4a5142] dark:text-[#c5c9ac] hover:bg-[#e2e5de] dark:hover:bg-[#333535] hover:text-red-600 dark:hover:text-[#ffb4ab] transition-all text-xs font-bold tracking-widest uppercase rounded-xl"
        >
          <LogOut size={16} />
          ENCERRAR SESSÃO
        </button>
      </div>
    </div>
  );
}

// forced sync
