import React, { useEffect, useState } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { LayoutDashboard, ClipboardList, Users, Banknote, LogOut, Settings, Bell, Search, Forklift, RefreshCw, Menu, X, Boxes, Clipboard, Truck, FileSpreadsheet, FileText, Sun, Moon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { supabase } from '../lib/supabase';
import { clsx } from 'clsx';

export function Layout() {
  const { profile, signOut, refreshProfile, loading } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = React.useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [sidebarImageError, setSidebarImageError] = useState(false);
  const [mobileImageError, setMobileImageError] = useState(false);

  const isAdmin = profile?.role?.toString().toLowerCase().trim() === 'admin';

  useEffect(() => {
    if (isAdmin) {
      fetchPendingCount();
      // Poll a cada 60 segundos
      const interval = setInterval(fetchPendingCount, 60000);
      return () => clearInterval(interval);
    }
  }, [isAdmin]);

  async function fetchPendingCount() {
    const { count } = await supabase
      .from('profiles')
      .select('*', { count: 'exact', head: true })
      .eq('is_approved', false);
    setPendingCount(count || 0);
  }

  const handleSignOut = async () => {
    await signOut();
    navigate('/auth');
  };

  const handleRefresh = async () => {
    await refreshProfile();
  };

  const navGroups = [
    {
      title: 'OS',
      items: [
        { to: '/', icon: LayoutDashboard, label: 'DASHBOARD' },
        { to: '/os', icon: ClipboardList, label: 'ORDENS DE SERVIÇO' },
        { to: '/customers', icon: Users, label: 'CLIENTES' },
        { to: '/machines', icon: Forklift, label: 'FROTA' },
      ],
    },
    {
      title: 'Locação',
      items: [
        { to: '/rentals', icon: Clipboard, label: 'LOCAÇÕES' },
      ],
    },
    {
      title: 'Suprimentos',
      items: [
        { to: '/estoque', icon: Boxes, label: 'ESTOQUE' },
        { to: '/entradas', icon: FileSpreadsheet, label: 'ENTRADA DE MATERIAIS' },
        { to: '/fornecedores', icon: Truck, label: 'FORNECEDORES' },
      ],
    },
    {
      title: 'Fiscal',
      items: [
        { to: '/nfe', icon: FileText, label: 'NOTAS FISCAIS (NF-E)' },
      ],
    },
    ...(isAdmin ? [
      {
        title: 'Admin',
        items: [
          { to: '/finance', icon: Banknote, label: 'PAINEL FINANCEIRO' },
          { to: '/admin', icon: Settings, label: 'ADMINISTRAÇÃO', badge: pendingCount > 0 ? pendingCount : null },
        ],
      },
    ] : []),
  ];

  return (
    <div className="flex h-screen bg-[#f4f5f2] dark:bg-[#121414] text-[#141714] dark:text-[#e2e2e2] font-['IBM_Plex_Sans'] overflow-hidden transition-colors duration-200">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex flex-col w-64 border border-[#d4d8cd] dark:border-[#444932] bg-white dark:bg-[#1e2020] m-4 mr-0 rounded-2xl overflow-hidden shadow-sm dark:shadow-none animate-fade-in">
        <div className="p-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#141714] dark:bg-transparent p-1 dark:p-0 flex items-center justify-center shrink-0">
              {sidebarImageError ? (
                <Forklift className="w-8 h-8 text-[#caf300] object-contain drop-shadow-[0_0_8px_rgba(202,243,0,0.4)]" />
              ) : (
                <img
                  src="https://lh3.googleusercontent.com/d/1uJWxuainApdp50CyOL6UyTmkudQ76pCE"
                  alt="Logo"
                  onError={() => setSidebarImageError(true)}
                  className="w-full h-full object-contain drop-shadow-[0_0_8px_rgba(202,243,0,0.4)]"
                  referrerPolicy="no-referrer"
                />
              )}
            </div>
            <div>
              <h1 className="text-xl font-bold text-[#141714] dark:text-[#caf300] tracking-tighter leading-tight">PD EMPILHADEIRAS</h1>
              <p className="text-[9px] font-bold text-[#4a5142] dark:text-[#c5c9ac] tracking-[0.1em]">Locação e Manutenção</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 px-3 space-y-4 overflow-y-auto">
          {navGroups.map((group, idx) => (
            <div key={group.title} className={clsx(idx > 0 && "pt-1")}>
              <div className="flex items-center gap-2 px-3 py-1 mb-1">
                <span className="w-1 h-3 bg-[#4d6600] dark:bg-[#caf300] rounded-full inline-block opacity-75"></span>
                <span className="text-[9px] font-black tracking-widest text-[#6b7361] dark:text-[#8f9378] uppercase font-['JetBrains_Mono']">
                  {group.title}
                </span>
              </div>
              <div className="space-y-1">
                {group.items.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) =>
                      clsx(
                        "flex items-center gap-3 px-4 py-2.5 text-xs font-bold font-['JetBrains_Mono'] tracking-widest transition-all rounded-lg relative",
                        isActive
                          ? "text-[#121414] bg-[#caf300] shadow-xs"
                          : "text-[#4a5142] dark:text-[#c5c9ac] hover:bg-[#e2e5de] dark:hover:bg-[#333535] hover:text-[#141714] dark:hover:text-[#caf300]"
                      )
                    }
                  >
                    <item.icon size={16} />
                    <span className="truncate">{item.label}</span>
                    {item.badge !== undefined && item.badge !== null && (
                      <span className="ml-auto bg-[#ffbf00] text-[#121414] text-[8px] font-black px-1.5 py-0.5 rounded-full min-w-[18px] text-center animate-pulse">
                        {item.badge}
                      </span>
                    )}
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>

        <div className="p-6 border-t border-[#d4d8cd] dark:border-[#444932] flex items-center gap-3">
          <div className="w-10 h-10 rounded bg-[#caf300] flex items-center justify-center text-[#121414] font-bold">
            {profile?.full_name?.charAt(0) || 'U'}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold font-['JetBrains_Mono'] truncate uppercase text-[#141714] dark:text-white">{profile?.full_name}</p>
            <p className="text-[10px] text-[#4a5142] dark:text-[#c5c9ac] uppercase flex items-center gap-2">
              {profile?.role === 'Admin' ? 'Administrador' : profile?.role === 'Employee' ? 'Técnico' : profile?.role}
              <button 
                onClick={handleRefresh}
                className="hover:text-[#4d6600] dark:hover:text-[#caf300] transition-colors p-1"
                title="Sincronizar Perfil"
              >
                <RefreshCw size={10} className={clsx(loading ? "animate-spin" : "")} />
              </button>
            </p>
          </div>
          <button onClick={handleSignOut} className="text-[#4a5142] dark:text-[#c5c9ac] hover:text-red-600 dark:hover:text-[#ffb4ab]" title="Sair">
            <LogOut size={16} />
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
        {/* TopBar */}
        <header className="h-14 md:h-16 bg-white dark:bg-[#121414] border-b-2 border-[#d4d8cd] dark:border-[#444932] flex items-center justify-between px-4 md:px-6 sticky top-0 z-50 transition-colors">
          <div className="md:hidden flex items-center gap-2">
             <button onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)} className="text-[#4d6600] dark:text-[#caf300] p-1">
               {isMobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
             </button>
             <div className="w-7 h-7 rounded-lg bg-[#141714] dark:bg-transparent p-0.5 dark:p-0 flex items-center justify-center shrink-0">
               {mobileImageError ? (
                 <Forklift className="w-5 h-5 text-[#caf300] object-contain" />
               ) : (
                 <img
                   src="https://lh3.googleusercontent.com/d/1uJWxuainApdp50CyOL6UyTmkudQ76pCE"
                   alt="Logo"
                   onError={() => setMobileImageError(true)}
                   className="w-full h-full object-contain"
                   referrerPolicy="no-referrer"
                 />
               )}
             </div>
             <h1 className="text-base font-bold text-[#141714] dark:text-[#caf300] tracking-tighter truncate max-w-[140px]">PD EMPILHADEIRAS</h1>
          </div>
          
          <div className="hidden md:flex items-center bg-[#f8f9f7] dark:bg-[#0c0f0f] border border-[#d4d8cd] dark:border-[#444932] rounded-xl px-4 py-1.5 w-64">
            <Search size={14} className="text-[#4a5142] dark:text-[#c5c9ac] mr-2" />
            <input
              type="text"
              placeholder="BUSCAR REGISTRO..."
              className="bg-transparent border-none focus:ring-0 focus:outline-none text-[10px] font-bold font-['JetBrains_Mono'] text-[#141714] dark:text-[#e2e2e2] placeholder:text-[#6b7361] dark:placeholder:text-[#8f9378] w-full"
            />
          </div>

          <div className="flex items-center gap-2 md:gap-3">
            <button
              onClick={toggleTheme}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-[#d4d8cd] dark:border-[#444932] bg-[#f8f9f7] dark:bg-[#1e2020] text-[#141714] dark:text-[#caf300] hover:border-[#4d6600] dark:hover:border-[#caf300] transition-colors text-[10px] font-bold font-['JetBrains_Mono'] uppercase tracking-wider"
              title={theme === 'dark' ? 'Mudar para Modo Claro' : 'Mudar para Modo Escuro'}
              aria-label={theme === 'dark' ? 'Mudar para Modo Claro' : 'Mudar para Modo Escuro'}
            >
              {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
              <span className="hidden sm:inline">{theme === 'dark' ? 'Claro' : 'Escuro'}</span>
            </button>
            <button className="text-[#4a5142] dark:text-[#c5c9ac] hover:text-[#4d6600] dark:hover:text-[#caf300] p-1.5 relative">
              <Bell size={18} />
            </button>
            {isAdmin && (
              <button 
                onClick={() => navigate('/admin')}
                className="text-[#4a5142] dark:text-[#c5c9ac] hover:text-[#4d6600] dark:hover:text-[#caf300] transition-colors p-1.5 relative"
                title="Painel Administrativo"
              >
                <Settings size={18} />
                {pendingCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-[#ffbf00] text-[#121414] text-[8px] font-black rounded-full flex items-center justify-center animate-pulse">
                    {pendingCount}
                  </span>
                )}
              </button>
            )}
          </div>
        </header>

        {/* Mobile Sidebar Overlay */}
        {isMobileMenuOpen && (
          <div className="md:hidden absolute top-14 inset-x-0 bottom-0 bg-[#f4f5f2] dark:bg-[#121414] z-40 overflow-y-auto">
            <nav className="flex flex-col p-4 space-y-4">
              {navGroups.map((group) => (
                <div key={group.title} className="space-y-1">
                  <div className="flex items-center gap-2 px-4 py-1.5 mb-1">
                    <span className="w-1 h-3 bg-[#4d6600] dark:bg-[#caf300] rounded-full inline-block opacity-70"></span>
                    <span className="text-[10px] font-black tracking-widest text-[#6b7361] dark:text-[#8f9378] uppercase font-['JetBrains_Mono']">
                      {group.title}
                    </span>
                  </div>
                  <div className="space-y-1">
                    {group.items.map((item) => (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        onClick={() => setIsMobileMenuOpen(false)}
                        className={({ isActive }) =>
                          clsx(
                            "flex items-center gap-3 px-4 py-3.5 rounded-xl text-xs font-bold font-['JetBrains_Mono'] tracking-widest transition-all relative",
                            isActive
                              ? "text-[#121414] bg-[#caf300] shadow-xs"
                              : "text-[#4a5142] dark:text-[#c5c9ac] hover:bg-[#e2e5de] dark:hover:bg-[#333535] hover:text-[#141714] dark:hover:text-[#caf300]"
                          )
                        }
                      >
                        <item.icon size={20} />
                        <span className="truncate">{item.label}</span>
                        {item.badge !== undefined && item.badge !== null && (
                          <span className="ml-auto bg-[#ffbf00] text-[#121414] text-[9px] font-black px-2 py-0.5 rounded-full animate-pulse">
                            {item.badge}
                          </span>
                        )}
                      </NavLink>
                    ))}
                  </div>
                </div>
              ))}
              <button 
                onClick={handleSignOut} 
                className="flex items-center gap-3 px-4 py-4 rounded-xl text-sm font-bold font-['JetBrains_Mono'] tracking-widest text-red-600 dark:text-[#ffb4ab] hover:bg-[#e2e5de] dark:hover:bg-[#333535] transition-all w-full text-left mt-4"
              >
                <LogOut size={22} />
                SAIR
              </button>
            </nav>
          </div>
        )}

        <main className="flex-1 overflow-y-auto p-4 md:p-10">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

// forced sync
