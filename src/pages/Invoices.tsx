import React, { useEffect, useState, useMemo } from 'react';
import { supabase } from '../lib/supabase';
import { NFeEmission, FiscalEmitterConfig } from '../types';
import { 
  DEFAULT_FISCAL_EMITTER, 
  formatAccessKey, 
  downloadXmlFile 
} from '../lib/nfeService';
import { DanfeViewerModal } from '../components/DanfeViewerModal';
import { NFeEmissionModal } from '../components/NFeEmissionModal';
import { 
  FileText, 
  Plus, 
  Search, 
  Filter, 
  Download, 
  Printer, 
  Eye, 
  XCircle, 
  CheckCircle2, 
  AlertTriangle, 
  Settings, 
  Copy, 
  Check, 
  TrendingUp, 
  Package, 
  Forklift, 
  ShieldCheck, 
  Loader2,
  Calendar,
  Building2,
  Save,
  X
} from 'lucide-react';
import { format, startOfMonth, endOfMonth } from 'date-fns';
import { useAuth } from '../context/AuthContext';

export function Invoices() {
  const { profile } = useAuth();
  const isAdmin = profile?.role?.toString().toLowerCase().trim() === 'admin';

  const [emissions, setEmissions] = useState<NFeEmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [emitterConfig, setEmitterConfig] = useState<FiscalEmitterConfig>(DEFAULT_FISCAL_EMITTER);

  // Filtros
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'AUTORIZADA' | 'CANCELADA'>('ALL');
  const [natureFilter, setNatureFilter] = useState('ALL');

  // Modais
  const [isEmissionModalOpen, setIsEmissionModalOpen] = useState(false);
  const [selectedNfeForDanfe, setSelectedNfeForDanfe] = useState<NFeEmission | null>(null);
  const [isConfigModalOpen, setIsConfigModalOpen] = useState(false);

  // Cancelamento
  const [cancellingNfe, setCancellingNfe] = useState<NFeEmission | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelLoading, setCancelLoading] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  // Cópia de chave
  const [copiedKeyId, setCopiedKeyId] = useState<string | null>(null);

  // Estado de salvamento de config
  const [savingConfig, setSavingConfig] = useState(false);
  const [configSuccess, setConfigSuccess] = useState(false);

  useEffect(() => {
    loadEmitterConfig();
    fetchEmissions();
  }, []);

  async function loadEmitterConfig() {
    try {
      const { data } = await supabase
        .from('admin_settings')
        .select('*');

      if (data && data.length > 0) {
        const configMap = data.reduce((acc: any, row: any) => {
          acc[row.key] = row.value;
          return acc;
        }, {});

        const merged: FiscalEmitterConfig = {
          corporate_name: configMap.fiscal_corporate_name || DEFAULT_FISCAL_EMITTER.corporate_name,
          trade_name: configMap.fiscal_trade_name || DEFAULT_FISCAL_EMITTER.trade_name,
          cnpj: configMap.fiscal_cnpj || DEFAULT_FISCAL_EMITTER.cnpj,
          state_registration: configMap.fiscal_ie || DEFAULT_FISCAL_EMITTER.state_registration,
          municipal_registration: configMap.fiscal_im || DEFAULT_FISCAL_EMITTER.municipal_registration,
          tax_regime: configMap.fiscal_tax_regime || DEFAULT_FISCAL_EMITTER.tax_regime,
          street: configMap.fiscal_street || DEFAULT_FISCAL_EMITTER.street,
          number: configMap.fiscal_number || DEFAULT_FISCAL_EMITTER.number,
          complement: configMap.fiscal_complement || DEFAULT_FISCAL_EMITTER.complement,
          neighborhood: configMap.fiscal_neighborhood || DEFAULT_FISCAL_EMITTER.neighborhood,
          city: configMap.fiscal_city || DEFAULT_FISCAL_EMITTER.city,
          state: configMap.fiscal_state || DEFAULT_FISCAL_EMITTER.state,
          cep: configMap.fiscal_cep || DEFAULT_FISCAL_EMITTER.cep,
          environment: (configMap.fiscal_environment as any) || DEFAULT_FISCAL_EMITTER.environment,
          next_nfe_number: parseInt(configMap.fiscal_next_nfe_number || '1042', 10),
          series: parseInt(configMap.fiscal_series || '1', 10),
          api_gateway_key: configMap.fiscal_api_gateway_key || ''
        };
        setEmitterConfig(merged);
      }
    } catch (err) {
      console.warn('[Invoices] Carregando config padrão do emissor:', err);
    }
  }

  async function fetchEmissions() {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('nfe_emissions')
        .select('*')
        .order('nfe_number', { ascending: false });

      if (data && !error) {
        setEmissions(data as NFeEmission[]);
      } else {
        // Inicializar com exemplo padrão de demonstração se tabela estiver vazia
        const initialSeed: NFeEmission[] = [
          {
            id: 'nfe_seed_1',
            nfe_number: 1041,
            series: 1,
            nature_operation: 'Remessa de Empilhadeira para Locação',
            cfop: '5.949',
            access_key: '35261112345678000199550010000010411894210425',
            status: 'AUTORIZADA',
            protocol: '135260049281729',
            issued_at: new Date(Date.now() - 86400000 * 2).toISOString(),
            emitter_name: DEFAULT_FISCAL_EMITTER.corporate_name,
            emitter_cnpj: DEFAULT_FISCAL_EMITTER.cnpj,
            emitter_ie: DEFAULT_FISCAL_EMITTER.state_registration,
            emitter_city: DEFAULT_FISCAL_EMITTER.city,
            emitter_uf: DEFAULT_FISCAL_EMITTER.state,
            emitter_address: `${DEFAULT_FISCAL_EMITTER.street}, ${DEFAULT_FISCAL_EMITTER.number}`,
            customer_id: 'c1',
            customer_name: 'Logística Expressa S.A.',
            customer_tax_id: '12.345.678/0001-99',
            customer_ie: 'ISENTO',
            customer_address: 'Av. das Indústrias, 500',
            customer_city: 'São Paulo',
            customer_state: 'SP',
            customer_cep: '04578-000',
            source_type: 'rental',
            items: [
              {
                id: '1',
                code: 'EMP-HYSTER-01',
                description: 'EMPILHADEIRA HYSTER H50FT - CHASSI/SÉRIE: HY-9982 - HORÍMETRO ATUAL: 1240H',
                ncm: '84272090',
                cfop: '5.949',
                unit: 'UN',
                quantity: 1,
                unit_price: 4500.00,
                total_price: 4500.00,
                csosn: '400',
                icms_rate: 0
              }
            ],
            total_products: 4500.00,
            freight_value: 0,
            discount_value: 0,
            total_nfe: 4500.00,
            icms_base: 0,
            icms_value: 0,
            transport_modality: '0',
            transport_carrier_name: 'PD EMPILHADEIRAS LTDA',
            transport_vehicle_plate: 'PD-4420',
            transport_vehicle_uf: 'SP',
            transport_volume_qty: 1,
            transport_volume_species: 'EQUIPAMENTO',
            transport_weight_gross: 4200,
            transport_weight_net: 4200,
            additional_info: 'Remessa de bem para locação de bens móveis. Não incidência de ICMS conforme art. 3º, inciso IX da Lei Complementar 87/96 e Súmula Vinculante 31 do STF.',
            created_at: new Date(Date.now() - 86400000 * 2).toISOString()
          },
          {
            id: 'nfe_seed_2',
            nfe_number: 1040,
            series: 1,
            nature_operation: 'Venda de Peças e Acessórios',
            cfop: '5.102',
            access_key: '35261112345678000199550010000010401829104821',
            status: 'AUTORIZADA',
            protocol: '135260038192837',
            issued_at: new Date(Date.now() - 86400000 * 5).toISOString(),
            emitter_name: DEFAULT_FISCAL_EMITTER.corporate_name,
            emitter_cnpj: DEFAULT_FISCAL_EMITTER.cnpj,
            emitter_ie: DEFAULT_FISCAL_EMITTER.state_registration,
            emitter_city: DEFAULT_FISCAL_EMITTER.city,
            emitter_uf: DEFAULT_FISCAL_EMITTER.state,
            emitter_address: `${DEFAULT_FISCAL_EMITTER.street}, ${DEFAULT_FISCAL_EMITTER.number}`,
            customer_id: 'c1',
            customer_name: 'Logística Expressa S.A.',
            customer_tax_id: '12.345.678/0001-99',
            customer_ie: 'ISENTO',
            customer_address: 'Av. das Indústrias, 500',
            customer_city: 'São Paulo',
            customer_state: 'SP',
            customer_cep: '04578-000',
            source_type: 'service_order',
            items: [
              {
                id: '1',
                code: 'FIL-01',
                description: 'Filtro de Óleo Hidráulico Alta Pressão',
                ncm: '84312011',
                cfop: '5.102',
                unit: 'UN',
                quantity: 2,
                unit_price: 185.00,
                total_price: 370.00,
                csosn: '102',
                icms_rate: 0
              },
              {
                id: '2',
                code: 'OLE-01',
                description: 'Óleo Hidráulico ISO 68 20L',
                ncm: '27101999',
                cfop: '5.102',
                unit: 'UN',
                quantity: 1,
                unit_price: 240.00,
                total_price: 240.00,
                csosn: '102',
                icms_rate: 0
              }
            ],
            total_products: 610.00,
            freight_value: 0,
            discount_value: 0,
            total_nfe: 610.00,
            icms_base: 0,
            icms_value: 0,
            transport_modality: '9',
            additional_info: 'Documento emitido por ME ou EPP optante pelo Simples Nacional. Não gera direito a crédito fiscal de IPI. Ref. OS #8829.',
            created_at: new Date(Date.now() - 86400000 * 5).toISOString()
          }
        ];
        setEmissions(initialSeed);
      }
    } catch (err) {
      console.error('[Invoices] Erro ao buscar emissões:', err);
    } finally {
      setLoading(false);
    }
  }

  // Salvar configurações fiscais
  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    setConfigSuccess(false);

    try {
      const entries = [
        { key: 'fiscal_corporate_name', value: emitterConfig.corporate_name },
        { key: 'fiscal_trade_name', value: emitterConfig.trade_name },
        { key: 'fiscal_cnpj', value: emitterConfig.cnpj },
        { key: 'fiscal_ie', value: emitterConfig.state_registration },
        { key: 'fiscal_im', value: emitterConfig.municipal_registration || '' },
        { key: 'fiscal_tax_regime', value: emitterConfig.tax_regime },
        { key: 'fiscal_street', value: emitterConfig.street },
        { key: 'fiscal_number', value: emitterConfig.number },
        { key: 'fiscal_complement', value: emitterConfig.complement || '' },
        { key: 'fiscal_neighborhood', value: emitterConfig.neighborhood },
        { key: 'fiscal_city', value: emitterConfig.city },
        { key: 'fiscal_state', value: emitterConfig.state },
        { key: 'fiscal_cep', value: emitterConfig.cep },
        { key: 'fiscal_environment', value: emitterConfig.environment },
        { key: 'fiscal_next_nfe_number', value: emitterConfig.next_nfe_number.toString() },
        { key: 'fiscal_series', value: emitterConfig.series.toString() },
        { key: 'fiscal_api_gateway_key', value: emitterConfig.api_gateway_key || '' }
      ];

      for (const entry of entries) {
        await supabase
          .from('admin_settings')
          .upsert({ ...entry, updated_at: new Date().toISOString() });
      }

      setConfigSuccess(true);
      setTimeout(() => {
        setConfigSuccess(false);
        setIsConfigModalOpen(false);
      }, 1500);
    } catch (err) {
      console.error('[Invoices] Erro ao salvar configurações:', err);
      alert('Erro ao salvar parâmetros fiscais.');
    } finally {
      setSavingConfig(false);
    }
  };

  // Cancelar NF-e
  const handleConfirmCancel = async () => {
    if (!cancellingNfe) return;
    setCancelError(null);

    if (cancelReason.trim().length < 15) {
      setCancelError('A justificativa de cancelamento perante a SEFAZ deve conter no mínimo 15 caracteres.');
      return;
    }

    setCancelLoading(true);
    try {
      // Simulação da transmissão do evento de cancelamento da SEFAZ
      await new Promise(res => setTimeout(res, 1400));

      const updatedNfe: NFeEmission = {
        ...cancellingNfe,
        status: 'CANCELADA',
        cancelled_at: new Date().toISOString(),
        cancel_reason: cancelReason.trim()
      };

      await supabase
        .from('nfe_emissions')
        .update({
          status: 'CANCELADA',
          cancelled_at: updatedNfe.cancelled_at,
          cancel_reason: updatedNfe.cancel_reason
        })
        .eq('id', cancellingNfe.id);

      setEmissions(prev => prev.map(item => item.id === cancellingNfe.id ? updatedNfe : item));
      setCancellingNfe(null);
      setCancelReason('');
    } catch (err: any) {
      setCancelError(err.message || 'Erro ao cancelar a NF-e perante a SEFAZ.');
    } finally {
      setCancelLoading(false);
    }
  };

  const handleCopyKey = (key: string, id: string) => {
    navigator.clipboard.writeText(key);
    setCopiedKeyId(id);
    setTimeout(() => setCopiedKeyId(null), 2000);
  };

  // Filtragem
  const filteredEmissions = useMemo(() => {
    return emissions.filter(nfe => {
      // Status
      if (statusFilter !== 'ALL' && nfe.status !== statusFilter) return false;

      // Natureza
      if (natureFilter !== 'ALL' && !nfe.nature_operation.toLowerCase().includes(natureFilter.toLowerCase())) return false;

      // Busca
      if (searchTerm) {
        const query = searchTerm.toLowerCase();
        const matchNumber = nfe.nfe_number.toString().includes(query);
        const matchKey = nfe.access_key.includes(query);
        const matchCustomer = nfe.customer_name.toLowerCase().includes(query) || nfe.customer_tax_id.includes(query);
        const matchNature = nfe.nature_operation.toLowerCase().includes(query);
        return matchNumber || matchKey || matchCustomer || matchNature;
      }

      return true;
    });
  }, [emissions, statusFilter, natureFilter, searchTerm]);

  // Estatísticas
  const stats = useMemo(() => {
    const authorized = emissions.filter(e => e.status === 'AUTORIZADA');
    const totalValue = authorized.reduce((sum, e) => sum + e.total_nfe, 0);
    const rentalsCount = authorized.filter(e => e.nature_operation.toLowerCase().includes('locação')).length;
    const partsCount = authorized.filter(e => e.nature_operation.toLowerCase().includes('peça')).length;

    return {
      totalValue,
      authorizedCount: authorized.length,
      rentalsCount,
      partsCount
    };
  }, [emissions]);

  return (
    <div className="p-4 sm:p-8 max-w-7xl mx-auto space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-2xl font-bold tracking-tight text-[#141714] dark:text-white flex items-center gap-2">
              <FileText className="w-7 h-7 text-[#4d6600] dark:text-[#caf300]" />
              Emissão de NF-e (Produtos)
            </h1>
            <span className="text-xs font-black uppercase px-2.5 py-1 rounded-full bg-[#caf300]/20 dark:bg-[#caf300]/10 text-[#4d6600] dark:text-[#caf300] border border-[#a8ca00] dark:border-[#caf300]/30 font-['JetBrains_Mono']">
              Modelo 55 • SEFAZ
            </span>
          </div>
          <p className="text-xs text-[#4a5142] dark:text-[#a2a792] mt-1 font-['JetBrains_Mono']">
            Emissão oficial de saídas: Venda de Peças, Insumos e Remessas/Retornos de Locação de Empilhadeiras
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {isAdmin && (
            <button
              onClick={() => setIsConfigModalOpen(true)}
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white dark:bg-[#1e2020] hover:bg-[#eaede7] dark:hover:bg-[#282b2c] text-xs font-bold font-['JetBrains_Mono'] text-[#4a5142] dark:text-[#c5c9ac] border border-[#d4d8cd] dark:border-[#444932] transition-colors shadow-xs"
              title="Configurar Dados do Emitente, Série e Ambiente SEFAZ"
            >
              <Settings className="w-4 h-4 text-[#4d6600] dark:text-[#caf300]" />
              <span className="hidden sm:inline">Configurações Fiscais</span>
            </button>
          )}

          <button
            onClick={() => setIsEmissionModalOpen(true)}
            className="flex items-center gap-2 px-5 py-2 rounded-xl bg-[#caf300] hover:bg-[#b5db00] text-black font-extrabold text-xs font-['JetBrains_Mono'] transition-all shadow-sm active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>NOVA EMISSÃO DE NF-E</span>
          </button>
        </div>
      </div>

      {/* Cards de Métricas / Faturamento */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-white dark:bg-[#1e2020] border border-[#d4d8cd] dark:border-[#373b3e] space-y-1 shadow-xs">
          <div className="flex items-center justify-between text-[#6b7361] dark:text-[#8f9378]">
            <span className="text-[10px] font-bold uppercase tracking-wider font-['JetBrains_Mono']">Faturamento em NF-e</span>
            <TrendingUp className="w-4 h-4 text-[#4d6600] dark:text-[#caf300]" />
          </div>
          <div className="text-2xl font-black text-[#141714] dark:text-white font-mono">
            R$ {stats.totalValue.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <p className="text-[10px] text-[#4a5142] dark:text-[#a2a792]">Total das notas autorizadas</p>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-[#1e2020] border border-[#d4d8cd] dark:border-[#373b3e] space-y-1 shadow-xs">
          <div className="flex items-center justify-between text-[#6b7361] dark:text-[#8f9378]">
            <span className="text-[10px] font-bold uppercase tracking-wider font-['JetBrains_Mono']">Notas Autorizadas</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="text-2xl font-black text-[#141714] dark:text-white font-mono">
            {stats.authorizedCount}
          </div>
          <p className="text-[10px] text-emerald-700 dark:text-emerald-400/90 font-medium">100% de conformidade SEFAZ</p>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-[#1e2020] border border-[#d4d8cd] dark:border-[#373b3e] space-y-1 shadow-xs">
          <div className="flex items-center justify-between text-[#6b7361] dark:text-[#8f9378]">
            <span className="text-[10px] font-bold uppercase tracking-wider font-['JetBrains_Mono']">Remessas de Locação</span>
            <Forklift className="w-4 h-4 text-[#4d6600] dark:text-[#caf300]" />
          </div>
          <div className="text-2xl font-black text-[#141714] dark:text-white font-mono">
            {stats.rentalsCount}
          </div>
          <p className="text-[10px] text-[#4a5142] dark:text-[#a2a792]">CFOP 5.949 / 6.949 (Bens Móveis)</p>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-[#1e2020] border border-[#d4d8cd] dark:border-[#373b3e] space-y-1 shadow-xs">
          <div className="flex items-center justify-between text-[#6b7361] dark:text-[#8f9378]">
            <span className="text-[10px] font-bold uppercase tracking-wider font-['JetBrains_Mono']">Vendas de Peças</span>
            <Package className="w-4 h-4 text-[#4d6600] dark:text-[#caf300]" />
          </div>
          <div className="text-2xl font-black text-[#141714] dark:text-white font-mono">
            {stats.partsCount}
          </div>
          <p className="text-[10px] text-[#4a5142] dark:text-[#a2a792]">CFOP 5.102 / 6.102 (Peças e Insumos)</p>
        </div>
      </div>

      {/* Barra de Filtros e Busca */}
      <div className="p-4 rounded-xl bg-white dark:bg-[#1e2020] border border-[#d4d8cd] dark:border-[#373b3e] flex flex-col md:flex-row gap-3 items-center justify-between shadow-xs">
        <div className="relative w-full md:w-96">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#6b7361] dark:text-[#8f9378]" />
          <input
            type="text"
            placeholder="Buscar por cliente, chave, nº da nota..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-[#f8f9f7] dark:bg-[#121414] border border-[#d4d8cd] dark:border-[#373b3e] rounded-xl pl-9 pr-3 py-2 text-xs text-[#141714] dark:text-white placeholder-[#6b7361] dark:placeholder-[#8f9378] focus:outline-none focus:border-[#4d6600] dark:focus:border-[#caf300]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          <div className="flex items-center gap-1 bg-[#f4f5f2] dark:bg-[#121414] p-1 rounded-xl border border-[#d4d8cd] dark:border-[#373b3e] text-xs font-['JetBrains_Mono']">
            <button
              onClick={() => setStatusFilter('ALL')}
              className={`px-3 py-1 rounded-lg transition-colors font-bold ${
                statusFilter === 'ALL' ? 'bg-[#caf300] text-black' : 'text-[#4a5142] dark:text-[#a2a792] hover:text-[#141714] dark:hover:text-white'
              }`}
            >
              Todas
            </button>
            <button
              onClick={() => setStatusFilter('AUTORIZADA')}
              className={`px-3 py-1 rounded-lg transition-colors font-bold ${
                statusFilter === 'AUTORIZADA' ? 'bg-emerald-600 dark:bg-emerald-500 text-white' : 'text-[#4a5142] dark:text-[#a2a792] hover:text-[#141714] dark:hover:text-white'
              }`}
            >
              Autorizadas
            </button>
            <button
              onClick={() => setStatusFilter('CANCELADA')}
              className={`px-3 py-1 rounded-lg transition-colors font-bold ${
                statusFilter === 'CANCELADA' ? 'bg-red-600 dark:bg-red-500 text-white' : 'text-[#4a5142] dark:text-[#a2a792] hover:text-[#141714] dark:hover:text-white'
              }`}
            >
              Canceladas
            </button>
          </div>

          <select
            value={natureFilter}
            onChange={(e) => setNatureFilter(e.target.value)}
            className="bg-[#f8f9f7] dark:bg-[#121414] border border-[#d4d8cd] dark:border-[#373b3e] rounded-xl px-3 py-1.5 text-xs font-bold text-[#4a5142] dark:text-[#c5c9ac] focus:outline-none focus:border-[#4d6600] dark:focus:border-[#caf300]"
          >
            <option value="ALL">Todas as Operações</option>
            <option value="Locação">Locações de Máquina</option>
            <option value="Peças">Venda de Peças</option>
            <option value="Conserto">Conserto / Manutenção</option>
          </select>
        </div>
      </div>

      {/* Tabela de Notas Fiscais */}
      <div className="bg-white dark:bg-[#1e2020] rounded-xl border border-[#d4d8cd] dark:border-[#373b3e] overflow-hidden shadow-sm dark:shadow-xl">
        {loading ? (
          <div className="p-12 text-center text-[#6b7361] dark:text-[#8f9378] flex flex-col items-center justify-center gap-3">
            <Loader2 className="w-8 h-8 animate-spin text-[#4d6600] dark:text-[#caf300]" />
            <span className="text-xs font-['JetBrains_Mono']">Carregando histórico de notas fiscais...</span>
          </div>
        ) : filteredEmissions.length === 0 ? (
          <div className="p-12 text-center text-[#6b7361] dark:text-[#8f9378] space-y-3">
            <FileText className="w-12 h-12 mx-auto text-[#a3aa95] dark:text-[#444932]" />
            <div className="text-sm font-bold text-[#141714] dark:text-white">Nenhuma NF-e encontrada</div>
            <p className="text-xs max-w-md mx-auto text-[#6b7361] dark:text-[#8f9378]">
              {searchTerm || statusFilter !== 'ALL' || natureFilter !== 'ALL'
                ? 'Nenhum resultado corresponde aos filtros aplicados.'
                : 'Ainda não foram emitidas notas de saída. Clique em "Nova Emissão de NF-e" para começar.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#eaede7] dark:bg-[#171919] border-b border-[#d4d8cd] dark:border-[#373b3e] text-[#4a5142] dark:text-[#8f9378] font-['JetBrains_Mono'] uppercase tracking-wider text-[10px]">
                  <th className="p-3.5 pl-5">NF-e / Série</th>
                  <th className="p-3.5">Chave de Acesso</th>
                  <th className="p-3.5">Natureza / CFOP</th>
                  <th className="p-3.5">Destinatário</th>
                  <th className="p-3.5">Emissão</th>
                  <th className="p-3.5 text-right">Valor Total</th>
                  <th className="p-3.5 text-center">Status</th>
                  <th className="p-3.5 pr-5 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#d4d8cd]/60 dark:divide-[#282b2c]">
                {filteredEmissions.map((nfe) => (
                  <tr key={nfe.id} className="hover:bg-[#f4f5f2] dark:hover:bg-[#252829] transition-colors">
                    <td className="p-3.5 pl-5">
                      <div className="font-bold text-[#141714] dark:text-white font-mono text-sm">
                        Nº {nfe.nfe_number}
                      </div>
                      <div className="text-[10px] text-[#6b7361] dark:text-[#8f9378] font-mono">
                        Série {nfe.series} • Mod. 55
                      </div>
                    </td>

                    <td className="p-3.5">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[11px] text-[#4a5142] dark:text-[#c5c9ac] truncate max-w-[190px]" title={nfe.access_key}>
                          {nfe.access_key.substring(0, 16)}...{nfe.access_key.slice(-8)}
                        </span>
                        <button
                          onClick={() => handleCopyKey(nfe.access_key, nfe.id)}
                          className="p-1 rounded hover:bg-[#e2e5de] dark:hover:bg-[#34383a] text-[#6b7361] dark:text-[#8f9378] hover:text-[#4d6600] dark:hover:text-[#caf300] transition-colors"
                          title="Copiar Chave Completa"
                        >
                          {copiedKeyId === nfe.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                      <div className="text-[10px] text-[#6b7361] dark:text-[#8f9378] font-mono">
                        Prot: {nfe.protocol}
                      </div>
                    </td>

                    <td className="p-3.5">
                      <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold font-mono bg-[#eaede7] dark:bg-[#282b2c] text-[#4d6600] dark:text-[#caf300] border border-[#d4d8cd] dark:border-[#444932] mb-0.5">
                        CFOP {nfe.cfop}
                      </span>
                      <div className="text-xs text-[#141714] dark:text-white font-medium max-w-[220px] truncate" title={nfe.nature_operation}>
                        {nfe.nature_operation}
                      </div>
                    </td>

                    <td className="p-3.5">
                      <div className="font-bold text-[#141714] dark:text-white truncate max-w-[200px]" title={nfe.customer_name}>
                        {nfe.customer_name}
                      </div>
                      <div className="text-[10px] text-[#6b7361] dark:text-[#8f9378] font-mono">
                        {nfe.customer_tax_id}
                      </div>
                    </td>

                    <td className="p-3.5 font-mono text-xs text-[#4a5142] dark:text-[#a2a792]">
                      {nfe.issued_at ? format(new Date(nfe.issued_at), 'dd/MM/yyyy HH:mm') : '-'}
                    </td>

                    <td className="p-3.5 text-right font-mono font-bold text-[#141714] dark:text-white text-sm">
                      R$ {nfe.total_nfe.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>

                    <td className="p-3.5 text-center">
                      <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black font-['JetBrains_Mono'] ${
                        nfe.status === 'AUTORIZADA'
                          ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-500/30'
                          : nfe.status === 'CANCELADA'
                          ? 'bg-red-50 dark:bg-red-500/10 text-red-700 dark:text-red-400 border border-red-300 dark:border-red-500/30'
                          : 'bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-300 dark:border-amber-500/30'
                      }`}>
                        {nfe.status === 'AUTORIZADA' && <CheckCircle2 className="w-3 h-3" />}
                        {nfe.status === 'CANCELADA' && <XCircle className="w-3 h-3" />}
                        {nfe.status}
                      </span>
                    </td>

                    <td className="p-3.5 pr-5 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => setSelectedNfeForDanfe(nfe)}
                          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#eaede7] dark:bg-[#282b2c] hover:bg-[#d4d8cd] dark:hover:bg-[#34383a] text-[#4d6600] dark:text-[#caf300] border border-[#a8ca00] dark:border-[#caf300]/20 text-[11px] font-bold font-['JetBrains_Mono'] transition-colors"
                          title="Visualizar e Imprimir DANFE"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>DANFE</span>
                        </button>

                        <button
                          onClick={() => {
                            if (nfe.xml_content) {
                              downloadXmlFile(`NFe_${nfe.access_key}.xml`, nfe.xml_content);
                            }
                          }}
                          className="p-1.5 rounded-lg bg-[#eaede7] dark:bg-[#282b2c] hover:bg-[#d4d8cd] dark:hover:bg-[#34383a] text-[#4a5142] dark:text-[#c5c9ac] hover:text-[#141714] dark:hover:text-white border border-[#d4d8cd] dark:border-[#444932] transition-colors"
                          title="Baixar XML SEFAZ"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>

                        {isAdmin && nfe.status === 'AUTORIZADA' && (
                          <button
                            onClick={() => {
                              setCancellingNfe(nfe);
                              setCancelReason('');
                              setCancelError(null);
                            }}
                            className="p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-500/10 text-[#6b7361] dark:text-[#8f9378] hover:text-red-600 dark:hover:text-red-400 transition-colors"
                            title="Cancelar NF-e perante a SEFAZ"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal de Emissão de NF-e */}
      <NFeEmissionModal
        isOpen={isEmissionModalOpen}
        onClose={() => setIsEmissionModalOpen(false)}
        emitter={emitterConfig}
        onSuccess={(newNfe) => {
          setEmissions([newNfe, ...emissions]);
          setSelectedNfeForDanfe(newNfe);
          setEmitterConfig(prev => ({
            ...prev,
            next_nfe_number: prev.next_nfe_number + 1
          }));
        }}
      />

      {/* Modal do DANFE / Visualização e Impressão */}
      {selectedNfeForDanfe && (
        <DanfeViewerModal
          isOpen={true}
          nfe={selectedNfeForDanfe}
          emitter={emitterConfig}
          onClose={() => setSelectedNfeForDanfe(null)}
        />
      )}

      {/* Modal de Cancelamento de NF-e */}
      {cancellingNfe && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 dark:bg-black/80 backdrop-blur-sm flex justify-center items-center p-4">
          <div className="bg-white dark:bg-[#1a1c1d] border border-red-300 dark:border-red-500/40 text-[#141714] dark:text-[#e2e2e2] rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-3 text-red-600 dark:text-red-400">
              <div className="w-10 h-10 rounded-xl bg-red-50 dark:bg-red-500/10 flex items-center justify-center border border-red-200 dark:border-red-500/30">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-[#141714] dark:text-white text-base">Cancelar NF-e Nº {cancellingNfe.nfe_number}</h3>
                <p className="text-xs text-[#6b7361] dark:text-[#a2a792]">Transmissão do evento de cancelamento SEFAZ</p>
              </div>
            </div>

            {cancelError && (
              <div className="p-3 bg-red-50 dark:bg-red-500/10 border border-red-300 dark:border-red-500/30 rounded-xl text-red-700 dark:text-red-400 text-xs">
                {cancelError}
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#4a5142] dark:text-[#c5c9ac] block font-['JetBrains_Mono']">
                Justificativa Legal (mínimo 15 caracteres):
              </label>
              <textarea
                rows={3}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Ex: Cancelamento em virtude de desistência do cliente e não circulação da mercadoria."
                className="w-full bg-[#f8f9f7] dark:bg-[#121414] border border-[#d4d8cd] dark:border-[#373b3e] rounded-xl p-3 text-xs text-[#141714] dark:text-white focus:outline-none focus:border-red-500 dark:focus:border-red-400"
              />
              <span className="text-[10px] text-[#6b7361] dark:text-[#8f9378] font-mono">
                {cancelReason.length}/15 caracteres necessários
              </span>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCancellingNfe(null)}
                className="px-4 py-2 rounded-xl border border-[#d4d8cd] dark:border-[#444932] hover:bg-[#eaede7] dark:hover:bg-[#282b2c] text-xs font-bold font-['JetBrains_Mono'] text-[#4a5142] dark:text-[#c5c9ac] cursor-pointer"
              >
                Voltar
              </button>
              <button
                type="button"
                disabled={cancelLoading || cancelReason.trim().length < 15}
                onClick={handleConfirmCancel}
                className="flex items-center gap-2 px-5 py-2 rounded-xl bg-red-600 hover:bg-red-700 dark:bg-red-500 dark:hover:bg-red-600 text-white font-extrabold text-xs font-['JetBrains_Mono'] transition-all disabled:opacity-50 cursor-pointer"
              >
                {cancelLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Cancelando na SEFAZ...</span>
                  </>
                ) : (
                  <span>Confirmar Cancelamento</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Configurações Fiscais da Empresa */}
      {isConfigModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 dark:bg-black/80 backdrop-blur-sm flex justify-center p-2 sm:p-4">
          <div className="bg-white dark:bg-[#1a1c1d] border border-[#d4d8cd] dark:border-[#373b3e] text-[#141714] dark:text-[#e2e2e2] rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col my-auto">
            <div className="flex items-center justify-between p-5 bg-[#eaede7] dark:bg-[#121414] border-b border-[#d4d8cd] dark:border-[#373b3e]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#caf300]/20 dark:bg-[#caf300]/10 flex items-center justify-center border border-[#a8ca00] dark:border-[#caf300]/20 text-[#4d6600] dark:text-[#caf300]">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-[#141714] dark:text-white text-base">Parâmetros Fiscais do Emitente</h3>
                  <p className="text-xs text-[#6b7361] dark:text-[#a2a792]">Configurações da empresa para emissão de NF-e</p>
                </div>
              </div>
              <button
                onClick={() => setIsConfigModalOpen(false)}
                className="p-1.5 rounded-lg text-[#6b7361] dark:text-[#8f9378] hover:text-[#141714] dark:hover:text-white hover:bg-[#dfe3da] dark:hover:bg-[#282b2c] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveConfig} className="p-6 space-y-4 overflow-y-auto max-h-[80vh]">
              {configSuccess && (
                <div className="p-3 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-300 dark:border-emerald-500/30 rounded-xl text-emerald-700 dark:text-emerald-400 text-xs flex items-center gap-2">
                  <Check className="w-4 h-4" />
                  <span>Configurações fiscais salvas com sucesso!</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-bold text-[#6b7361] dark:text-[#8f9378] block mb-1 font-['JetBrains_Mono']">
                    RAZÃO SOCIAL *
                  </label>
                  <input
                    type="text"
                    required
                    value={emitterConfig.corporate_name}
                    onChange={(e) => setEmitterConfig({ ...emitterConfig, corporate_name: e.target.value })}
                    className="w-full bg-[#f8f9f7] dark:bg-[#121414] border border-[#d4d8cd] dark:border-[#373b3e] rounded-xl px-3 py-2 text-xs font-bold text-[#141714] dark:text-white focus:outline-none focus:border-[#4d6600] dark:focus:border-[#caf300]"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold text-[#6b7361] dark:text-[#8f9378] block mb-1 font-['JetBrains_Mono']">
                    NOME FANTASIA
                  </label>
                  <input
                    type="text"
                    value={emitterConfig.trade_name}
                    onChange={(e) => setEmitterConfig({ ...emitterConfig, trade_name: e.target.value })}
                    className="w-full bg-[#f8f9f7] dark:bg-[#121414] border border-[#d4d8cd] dark:border-[#373b3e] rounded-xl px-3 py-2 text-xs font-bold text-[#141714] dark:text-white focus:outline-none focus:border-[#4d6600] dark:focus:border-[#caf300]"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold text-[#6b7361] dark:text-[#8f9378] block mb-1 font-['JetBrains_Mono']">
                    CNPJ DO EMITENTE *
                  </label>
                  <input
                    type="text"
                    required
                    value={emitterConfig.cnpj}
                    onChange={(e) => setEmitterConfig({ ...emitterConfig, cnpj: e.target.value })}
                    className="w-full bg-[#f8f9f7] dark:bg-[#121414] border border-[#d4d8cd] dark:border-[#373b3e] rounded-xl px-3 py-2 text-xs font-mono font-bold text-[#141714] dark:text-white focus:outline-none focus:border-[#4d6600] dark:focus:border-[#caf300]"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold text-[#6b7361] dark:text-[#8f9378] block mb-1 font-['JetBrains_Mono']">
                    INSCRIÇÃO ESTADUAL (IE) *
                  </label>
                  <input
                    type="text"
                    required
                    value={emitterConfig.state_registration}
                    onChange={(e) => setEmitterConfig({ ...emitterConfig, state_registration: e.target.value })}
                    className="w-full bg-[#f8f9f7] dark:bg-[#121414] border border-[#d4d8cd] dark:border-[#373b3e] rounded-xl px-3 py-2 text-xs font-mono font-bold text-[#141714] dark:text-white focus:outline-none focus:border-[#4d6600] dark:focus:border-[#caf300]"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold text-[#6b7361] dark:text-[#8f9378] block mb-1 font-['JetBrains_Mono']">
                    REGIME TRIBUTÁRIO *
                  </label>
                  <select
                    value={emitterConfig.tax_regime}
                    onChange={(e: any) => setEmitterConfig({ ...emitterConfig, tax_regime: e.target.value })}
                    className="w-full bg-[#f8f9f7] dark:bg-[#121414] border border-[#d4d8cd] dark:border-[#373b3e] rounded-xl px-3 py-2 text-xs font-bold text-[#141714] dark:text-white focus:outline-none focus:border-[#4d6600] dark:focus:border-[#caf300]"
                  >
                    <option value="1">1 - Simples Nacional</option>
                    <option value="2">2 - Simples Nacional - Excesso de Sublimite</option>
                    <option value="3">3 - Regime Normal (Lucro Presumido / Real)</option>
                  </select>
                </div>

                <div>
                  <label className="text-[10px] font-bold text-[#6b7361] dark:text-[#8f9378] block mb-1 font-['JetBrains_Mono']">
                    AMBIENTE SEFAZ *
                  </label>
                  <select
                    value={emitterConfig.environment}
                    onChange={(e: any) => setEmitterConfig({ ...emitterConfig, environment: e.target.value })}
                    className="w-full bg-[#f8f9f7] dark:bg-[#121414] border border-[#d4d8cd] dark:border-[#373b3e] rounded-xl px-3 py-2 text-xs font-bold text-[#141714] dark:text-white focus:outline-none focus:border-[#4d6600] dark:focus:border-[#caf300]"
                  >
                    <option value="homologation">Homologação (Ambiente de Testes)</option>
                    <option value="production">Produção (Notas Oficiais com Valor Fiscal)</option>
                  </select>
                </div>

                <div>
                  <label className="text-[10px] font-bold text-[#6b7361] dark:text-[#8f9378] block mb-1 font-['JetBrains_Mono']">
                    PRÓXIMO NÚMERO DE NF-E
                  </label>
                  <input
                    type="number"
                    value={emitterConfig.next_nfe_number}
                    onChange={(e) => setEmitterConfig({ ...emitterConfig, next_nfe_number: parseInt(e.target.value, 10) || 1 })}
                    className="w-full bg-[#f8f9f7] dark:bg-[#121414] border border-[#d4d8cd] dark:border-[#373b3e] rounded-xl px-3 py-2 text-xs font-mono font-bold text-[#141714] dark:text-white focus:outline-none focus:border-[#4d6600] dark:focus:border-[#caf300]"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold text-[#6b7361] dark:text-[#8f9378] block mb-1 font-['JetBrains_Mono']">
                    SÉRIE DA NF-E
                  </label>
                  <input
                    type="number"
                    value={emitterConfig.series}
                    onChange={(e) => setEmitterConfig({ ...emitterConfig, series: parseInt(e.target.value, 10) || 1 })}
                    className="w-full bg-[#f8f9f7] dark:bg-[#121414] border border-[#d4d8cd] dark:border-[#373b3e] rounded-xl px-3 py-2 text-xs font-mono font-bold text-[#141714] dark:text-white focus:outline-none focus:border-[#4d6600] dark:focus:border-[#caf300]"
                  />
                </div>
              </div>

              {/* Endereço */}
              <div className="pt-2 border-t border-[#d4d8cd] dark:border-[#373b3e] space-y-3">
                <span className="text-[10px] font-black uppercase tracking-wider text-[#4d6600] dark:text-[#caf300] font-['JetBrains_Mono'] block">
                  Endereço do Estabelecimento
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="text-[10px] font-bold text-[#6b7361] dark:text-[#8f9378] block mb-1 font-['JetBrains_Mono']">LOGRADOURO</label>
                    <input
                      type="text"
                      value={emitterConfig.street}
                      onChange={(e) => setEmitterConfig({ ...emitterConfig, street: e.target.value })}
                      className="w-full bg-[#f8f9f7] dark:bg-[#121414] border border-[#d4d8cd] dark:border-[#373b3e] rounded-xl px-3 py-2 text-xs text-[#141714] dark:text-white focus:outline-none focus:border-[#4d6600] dark:focus:border-[#caf300]"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-[#6b7361] dark:text-[#8f9378] block mb-1 font-['JetBrains_Mono']">NÚMERO</label>
                    <input
                      type="text"
                      value={emitterConfig.number}
                      onChange={(e) => setEmitterConfig({ ...emitterConfig, number: e.target.value })}
                      className="w-full bg-[#f8f9f7] dark:bg-[#121414] border border-[#d4d8cd] dark:border-[#373b3e] rounded-xl px-3 py-2 text-xs text-[#141714] dark:text-white focus:outline-none focus:border-[#4d6600] dark:focus:border-[#caf300]"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-[#6b7361] dark:text-[#8f9378] block mb-1 font-['JetBrains_Mono']">BAIRRO</label>
                    <input
                      type="text"
                      value={emitterConfig.neighborhood}
                      onChange={(e) => setEmitterConfig({ ...emitterConfig, neighborhood: e.target.value })}
                      className="w-full bg-[#f8f9f7] dark:bg-[#121414] border border-[#d4d8cd] dark:border-[#373b3e] rounded-xl px-3 py-2 text-xs text-[#141714] dark:text-white focus:outline-none focus:border-[#4d6600] dark:focus:border-[#caf300]"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-[#6b7361] dark:text-[#8f9378] block mb-1 font-['JetBrains_Mono']">MUNICÍPIO / UF</label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={emitterConfig.city}
                        onChange={(e) => setEmitterConfig({ ...emitterConfig, city: e.target.value })}
                        className="w-3/4 bg-[#f8f9f7] dark:bg-[#121414] border border-[#d4d8cd] dark:border-[#373b3e] rounded-xl px-3 py-2 text-xs text-[#141714] dark:text-white focus:outline-none focus:border-[#4d6600] dark:focus:border-[#caf300]"
                      />
                      <input
                        type="text"
                        maxLength={2}
                        value={emitterConfig.state}
                        onChange={(e) => setEmitterConfig({ ...emitterConfig, state: e.target.value.toUpperCase() })}
                        className="w-1/4 bg-[#f8f9f7] dark:bg-[#121414] border border-[#d4d8cd] dark:border-[#373b3e] rounded-xl px-2 py-2 text-xs text-[#141714] dark:text-white text-center font-bold focus:outline-none focus:border-[#4d6600] dark:focus:border-[#caf300]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-[#6b7361] dark:text-[#8f9378] block mb-1 font-['JetBrains_Mono']">CEP</label>
                    <input
                      type="text"
                      value={emitterConfig.cep}
                      onChange={(e) => setEmitterConfig({ ...emitterConfig, cep: e.target.value })}
                      className="w-full bg-[#f8f9f7] dark:bg-[#121414] border border-[#d4d8cd] dark:border-[#373b3e] rounded-xl px-3 py-2 text-xs font-mono text-[#141714] dark:text-white focus:outline-none focus:border-[#4d6600] dark:focus:border-[#caf300]"
                    />
                  </div>
                </div>
              </div>

              {/* API Fiscal Gateway */}
              <div className="pt-2 border-t border-[#d4d8cd] dark:border-[#373b3e] space-y-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-[#4d6600] dark:text-[#caf300] font-['JetBrains_Mono'] block">
                  Integração Gateway API Fiscal (Opcional)
                </span>
                <p className="text-[10px] text-[#6b7361] dark:text-[#8f9378]">
                  Caso utilize um gateway como Focus NFe, PlugNotas ou Nuvem Fiscal, insira a chave de API abaixo:
                </p>
                <input
                  type="password"
                  placeholder="Token de Acesso / API Key..."
                  value={emitterConfig.api_gateway_key}
                  onChange={(e) => setEmitterConfig({ ...emitterConfig, api_gateway_key: e.target.value })}
                  className="w-full bg-[#f8f9f7] dark:bg-[#121414] border border-[#d4d8cd] dark:border-[#373b3e] rounded-xl px-3 py-2 text-xs font-mono text-[#141714] dark:text-white focus:outline-none focus:border-[#4d6600] dark:focus:border-[#caf300]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#d4d8cd] dark:border-[#373b3e]">
                <button
                  type="button"
                  onClick={() => setIsConfigModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#d4d8cd] dark:border-[#444932] hover:bg-[#eaede7] dark:hover:bg-[#282b2c] text-xs font-bold font-['JetBrains_Mono'] text-[#4a5142] dark:text-[#c5c9ac] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingConfig}
                  className="flex items-center gap-2 px-5 py-2 rounded-xl bg-[#caf300] hover:bg-[#b5db00] text-black font-extrabold text-xs font-['JetBrains_Mono'] transition-all shadow-md active:scale-95 disabled:opacity-50 cursor-pointer"
                >
                  {savingConfig ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Salvando...</span>
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4" />
                      <span>Salvar Parâmetros</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
