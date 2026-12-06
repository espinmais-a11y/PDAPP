import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { InventoryItem, Supplier } from '../types';
import { parseNFeXml, ParsedNFeXmlData } from '../lib/nfeXmlParser';
import { 
  FileSpreadsheet, 
  Search, 
  Plus, 
  FileText, 
  Loader2, 
  X, 
  Check, 
  Boxes, 
  ArrowUpRight,
  Upload,
  FileCode,
  AlertTriangle,
  CheckCircle2,
  Building2,
  RefreshCw,
  UserPlus,
  Link2
} from 'lucide-react';
import { clsx } from 'clsx';

interface InventoryEntry {
  id: string;
  date: string;
  supplier: string;
  item_code: string;
  item_name: string;
  quantity: number;
  invoice_number: string;
  user_name: string;
  created_at: string;
}

interface XmlMappedItem {
  lineNumber: number;
  included: boolean;
  xmlCode: string;
  xmlDescription: string;
  xmlUnit: string;
  xmlQuantity: number;
  xmlUnitPrice: number;
  xmlTotalPrice: number;
  ncm: string;
  cfop: string;
  matchedByExactSku: boolean;
  targetInventoryId: string;
  skuSearchQuery: string;
  skuDropdownOpen: boolean;
  entryQuantity: number;
  unitPrice: number;
}

function maskCNPJ(value: string): string {
  const clean = value.replace(/\D/g, '').slice(0, 14);
  if (!clean) return '';
  if (clean.length <= 2) return clean;
  if (clean.length <= 5) return `${clean.slice(0, 2)}.${clean.slice(2)}`;
  if (clean.length <= 8) return `${clean.slice(0, 2)}.${clean.slice(2, 5)}.${clean.slice(5)}`;
  if (clean.length <= 12) return `${clean.slice(0, 2)}.${clean.slice(2, 5)}.${clean.slice(5, 8)}/${clean.slice(8)}`;
  return `${clean.slice(0, 2)}.${clean.slice(2, 5)}.${clean.slice(5, 8)}/${clean.slice(8, 12)}-${clean.slice(12)}`;
}

function maskPhone(value: string): string {
  const clean = value.replace(/\D/g, '').slice(0, 11);
  if (!clean) return '';
  if (clean.length <= 2) return `(${clean}`;
  if (clean.length <= 6) return `(${clean.slice(0, 2)}) ${clean.slice(2)}`;
  if (clean.length <= 10) return `(${clean.slice(0, 2)}) ${clean.slice(2, 6)}-${clean.slice(6)}`;
  return `(${clean.slice(0, 2)}) ${clean.slice(2, 7)}-${clean.slice(7)}`;
}

function isValidCNPJ(cnpj: string): boolean {
  const clean = cnpj.replace(/\D/g, '');
  if (clean.length !== 14) return false;
  if (/^(\d)\1+$/.test(clean)) return false;
  let size = clean.length - 2;
  let numbers = clean.substring(0, size);
  const digits = clean.substring(size);
  let sum = 0;
  let pos = size - 7;
  for (let i = size; i >= 1; i--) {
    sum += Number(numbers.charAt(size - i)) * pos--;
    if (pos < 2) pos = 9;
  }
  let result = sum % 11 < 2 ? 0 : 11 - (sum % 11);
  if (result !== Number(digits.charAt(0))) return false;
  size = size + 1;
  numbers = clean.substring(0, size);
  sum = 0;
  pos = size - 7;
  for (let i = size; i >= 1; i--) {
    sum += Number(numbers.charAt(size - i)) * pos--;
    if (pos < 2) pos = 9;
  }
  result = sum % 11 < 2 ? 0 : 11 - (sum % 11);
  return result === Number(digits.charAt(1));
}

export function MaterialEntries() {
  const navigate = useNavigate();
  const { profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // General lists
  const [entries, setEntries] = useState<InventoryEntry[]>([]);
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);

  // Filtering for list
  const [listSearch, setListSearch] = useState('');

  // Modal & Mode State
  const [showForm, setShowForm] = useState(false);
  const [entryMode, setEntryMode] = useState<'xml' | 'manual'>('xml');

  // Manual Lançamento State
  const [entryDate, setEntryDate] = useState(new Date().toISOString().split('T')[0]);
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [selectedSupplierId, setSelectedSupplierId] = useState('');
  const [supplierQuery, setSupplierQuery] = useState('');
  const [supplierDropdownOpen, setSupplierDropdownOpen] = useState(false);
  const [selectedItemId, setSelectedItemId] = useState('');
  const [itemQuery, setItemQuery] = useState('');
  const [itemDropdownOpen, setItemDropdownOpen] = useState(false);
  const [quantity, setQuantity] = useState<number | ''>('');
  const [launching, setLaunching] = useState(false);

  // XML Import State
  const xmlInputRef = useRef<HTMLInputElement | null>(null);
  const [isDraggingXml, setIsDraggingXml] = useState(false);
  const [xmlFileName, setXmlFileName] = useState('');
  const [parsedXml, setParsedXml] = useState<ParsedNFeXmlData | null>(null);
  const [xmlEntryDate, setXmlEntryDate] = useState(new Date().toISOString().split('T')[0]);
  const [xmlInvoiceNumber, setXmlInvoiceNumber] = useState('');
  const [xmlSelectedSupplierId, setXmlSelectedSupplierId] = useState('');
  const [xmlSupplierFound, setXmlSupplierFound] = useState(false);
  const [showQuickSupplierForm, setShowQuickSupplierForm] = useState(false);
  const [quickSupName, setQuickSupName] = useState('');
  const [quickSupTaxId, setQuickSupTaxId] = useState('');
  const [quickSupPhone, setQuickSupPhone] = useState('');
  const [quickSupEmail, setQuickSupEmail] = useState('');
  const [quickSupError, setQuickSupError] = useState<string | null>(null);
  const [savingQuickSupplier, setSavingQuickSupplier] = useState(false);

  const [xmlMappedItems, setXmlMappedItems] = useState<XmlMappedItem[]>([]);
  const [updateExistingPrices, setUpdateExistingPrices] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  async function fetchData() {
    try {
      setLoading(true);
      setError(null);
      const [entriesRes, itemsRes, suppliersRes] = await Promise.all([
        supabase.from('inventory_entries').select('*').order('created_at', { ascending: false }),
        supabase.from('inventory').select('*').order('code'),
        supabase.from('suppliers').select('*').order('name')
      ]);

      if (entriesRes.error) throw entriesRes.error;
      if (itemsRes.error) throw itemsRes.error;
      if (suppliersRes.error) throw suppliersRes.error;

      setEntries((entriesRes.data || []) as InventoryEntry[]);
      setItems((itemsRes.data || []) as InventoryItem[]);
      setSuppliers((suppliersRes.data || []) as Supplier[]);
    } catch (err: any) {
      console.error('[MaterialEntries] Error loading data:', err);
      setError('Erro ao carregar dados de entradas e catálogo.');
    } finally {
      setLoading(false);
    }
  }

  // Handle supplier select (Manual)
  const handleSelectSupplier = (s: Supplier) => {
    setSelectedSupplierId(s.id);
    setSupplierQuery(s.name);
    setSupplierDropdownOpen(false);
  };

  // Handle item select (Manual)
  const handleSelectItem = (item: InventoryItem) => {
    setSelectedItemId(item.id);
    setItemQuery(`[${item.code}] ${item.name}`);
    setItemDropdownOpen(false);
  };

  const filteredSuppliersInput = suppliers.filter(s => {
    if (!supplierQuery) return true;
    const q = supplierQuery.toLowerCase();
    return s.name.toLowerCase().includes(q) || s.tax_id.includes(q);
  });

  const filteredItemsInput = items.filter(item => {
    if (!itemQuery) return true;
    const q = itemQuery.toLowerCase();
    return item.code.toLowerCase().includes(q) || item.name.toLowerCase().includes(q);
  });

  const resetXmlState = () => {
    setXmlFileName('');
    setParsedXml(null);
    setXmlEntryDate(new Date().toISOString().split('T')[0]);
    setXmlInvoiceNumber('');
    setXmlSelectedSupplierId('');
    setXmlSupplierFound(false);
    setShowQuickSupplierForm(false);
    setQuickSupName('');
    setQuickSupTaxId('');
    setQuickSupPhone('');
    setQuickSupEmail('');
    setQuickSupError(null);
    setXmlMappedItems([]);
    setUpdateExistingPrices(true);
    if (xmlInputRef.current) {
      xmlInputRef.current.value = '';
    }
  };

  const handleOpenForm = () => {
    setEntryDate(new Date().toISOString().split('T')[0]);
    setInvoiceNumber('');
    setSelectedSupplierId('');
    setSupplierQuery('');
    setSelectedItemId('');
    setItemQuery('');
    setQuantity('');
    resetXmlState();
    setEntryMode('xml');
    setError(null);
    setShowForm(true);
  };

  const processXmlFile = async (file: File) => {
    setError(null);
    if (!file.name.toLowerCase().endsWith('.xml') && !file.type.includes('xml')) {
      setError('Selecione um arquivo no formato .XML válido de Nota Fiscal Eletrônica.');
      return;
    }

    try {
      const content = await file.text();
      const parsed = parseNFeXml(content);

      setXmlFileName(file.name);
      setParsedXml(parsed);
      setXmlEntryDate(parsed.issueDate);
      setXmlInvoiceNumber(parsed.invoiceNumber);

      // Localizar fornecedor pelo CNPJ ou Razão Social
      const matchedSupplier = suppliers.find(s => {
        const sDigits = (s.tax_id || '').replace(/\D/g, '');
        if (parsed.supplier.rawTaxId && sDigits && sDigits === parsed.supplier.rawTaxId) {
          return true;
        }
        return s.name.trim().toUpperCase() === parsed.supplier.name.trim().toUpperCase();
      });

      if (matchedSupplier) {
        setXmlSelectedSupplierId(matchedSupplier.id);
        setXmlSupplierFound(true);
        setShowQuickSupplierForm(false);
      } else {
        setXmlSelectedSupplierId('');
        setXmlSupplierFound(false);
        setShowQuickSupplierForm(true);
      }

      setQuickSupName(parsed.supplier.name);
      setQuickSupTaxId(maskCNPJ(parsed.supplier.rawTaxId || parsed.supplier.taxId));
      setQuickSupPhone(maskPhone(parsed.supplier.phone || ''));
      setQuickSupEmail(parsed.supplier.email || '');
      setQuickSupError(null);

      // Localizar itens pelo mesmo SKU (cProd === inventory.code)
      const mapped: XmlMappedItem[] = parsed.items.map(xmlItem => {
        const matchedInv = items.find(
          inv => inv.code.trim().toUpperCase() === xmlItem.code.trim().toUpperCase()
        );

        return {
          lineNumber: xmlItem.lineNumber,
          included: xmlItem.quantity > 0,
          xmlCode: xmlItem.code,
          xmlDescription: xmlItem.description,
          xmlUnit: xmlItem.unit,
          xmlQuantity: xmlItem.quantity,
          xmlUnitPrice: xmlItem.unitPrice,
          xmlTotalPrice: xmlItem.totalPrice,
          ncm: xmlItem.ncm,
          cfop: xmlItem.cfop,
          matchedByExactSku: Boolean(matchedInv),
          targetInventoryId: matchedInv ? matchedInv.id : '',
          skuSearchQuery: matchedInv ? `[${matchedInv.code}] ${matchedInv.name}` : '',
          skuDropdownOpen: false,
          entryQuantity: xmlItem.quantity,
          unitPrice: xmlItem.unitPrice
        };
      });

      setXmlMappedItems(mapped);
    } catch (err: any) {
      console.error('[MaterialEntries] XML parse error:', err);
      setError(err.message || 'Não foi possível ler o arquivo XML da Nota Fiscal.');
      setParsedXml(null);
    }
  };

  const handleXmlFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processXmlFile(file);
    }
  };

  const handleXmlDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingXml(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processXmlFile(file);
    }
  };

  const updateMappedItem = (lineNumber: number, changes: Partial<XmlMappedItem>) => {
    setXmlMappedItems(prev => prev.map(row => row.lineNumber === lineNumber ? { ...row, ...changes } : row));
  };

  const handleSaveQuickSupplier = async () => {
    setQuickSupError(null);
    const nameUpper = quickSupName.trim().toUpperCase();
    const taxClean = quickSupTaxId.replace(/\D/g, '');
    const emailTrim = quickSupEmail.trim().toLowerCase();
    const phoneClean = quickSupPhone.replace(/\D/g, '');

    if (!nameUpper || !taxClean) {
      setQuickSupError('Razão Social e CNPJ são obrigatórios para cadastrar o fornecedor.');
      return;
    }

    if (taxClean.length !== 14 || !isValidCNPJ(taxClean)) {
      setQuickSupError('O CNPJ informado é inválido. Verifique os 14 dígitos.');
      return;
    }

    if (emailTrim && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrim)) {
      setQuickSupError('O e-mail de contato informado é inválido.');
      return;
    }

    if (phoneClean && phoneClean.length !== 10 && phoneClean.length !== 11) {
      setQuickSupError('O telefone deve conter 10 ou 11 dígitos com DDD.');
      return;
    }

    // Verifica se já existe um fornecedor com este CNPJ
    const existingDup = suppliers.find(s => s.tax_id.replace(/\D/g, '') === taxClean);
    if (existingDup) {
      setXmlSelectedSupplierId(existingDup.id);
      setXmlSupplierFound(true);
      setShowQuickSupplierForm(false);
      return;
    }

    setSavingQuickSupplier(true);
    try {
      const payload = {
        name: nameUpper,
        tax_id: maskCNPJ(taxClean),
        phone: quickSupPhone.trim() || null,
        contact_email: emailTrim || null,
        created_at: new Date().toISOString()
      };

      const { data: inserted, error: insErr } = await supabase
        .from('suppliers')
        .insert([payload]);

      if (insErr) throw insErr;

      const createdSupplier = (inserted && inserted[0]) as Supplier | undefined;
      if (createdSupplier) {
        setSuppliers(prev => [...prev, createdSupplier].sort((a, b) => a.name.localeCompare(b.name)));
        setXmlSelectedSupplierId(createdSupplier.id);
        setXmlSupplierFound(true);
        setShowQuickSupplierForm(false);
        setError(null);
      } else {
        await fetchData();
      }
    } catch (err: any) {
      console.error('[MaterialEntries] Quick supplier save error:', err);
      setQuickSupError(err.message || 'Erro ao salvar fornecedor no banco de dados.');
    } finally {
      setSavingQuickSupplier(false);
    }
  };

  const handleXmlLaunch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!parsedXml) {
      setError('Carregue um arquivo XML de NF-e antes de confirmar a entrada.');
      return;
    }

    setError(null);
    setSuccess(null);

    const nfUpper = xmlInvoiceNumber.trim().toUpperCase();
    if (!nfUpper) {
      setError('O número da Nota Fiscal (NF) é obrigatório.');
      return;
    }

    if (!xmlEntryDate) {
      setError('A data de emissão da NF é obrigatória.');
      return;
    }

    // Regra 1: Fornecedor deve estar cadastrado e selecionado
    const selectedSupplier = suppliers.find(s => s.id === xmlSelectedSupplierId);
    if (!selectedSupplier) {
      setError('Fornecedor não encontrado no cadastro! Cadastre o fornecedor do XML ou selecione um fornecedor já cadastrado para prosseguir.');
      return;
    }

    const activeItems = xmlMappedItems.filter(it => it.included);
    if (activeItems.length === 0) {
      setError('Selecione pelo menos 1 item da NF-e para gerar a entrada no estoque.');
      return;
    }

    // Regra 2: Todos os itens incluídos precisam estar vinculados a um SKU existente no estoque
    const missingSkuItems = activeItems.filter(row => !row.targetInventoryId);
    if (missingSkuItems.length > 0) {
      const codesList = missingSkuItems.map(i => i.xmlCode).join(', ');
      setError(
        `SKU não localizado no estoque para: ${codesList}. Selecione e vincule um SKU existente no estoque para cada item pendente antes de confirmar.`
      );
      return;
    }

    for (const row of activeItems) {
      if (Number(row.entryQuantity) <= 0) {
        setError(`O item "${row.xmlDescription}" precisa ter quantidade de entrada maior que zero.`);
        return;
      }
    }

    setLaunching(true);

    try {
      const workingInventoryMap = new Map<string, InventoryItem>();
      items.forEach(item => workingInventoryMap.set(item.id, { ...item }));

      let totalUnitsAdded = 0;

      for (const row of activeItems) {
        const qtyToAdd = Number(row.entryQuantity);
        const unitPriceNum = Number(row.unitPrice) || 0;
        const existing = workingInventoryMap.get(row.targetInventoryId);

        if (!existing) {
          throw new Error(`Item de estoque selecionado para "${row.xmlDescription}" não foi encontrado.`);
        }

        const newQty = Number(existing.quantity) + qtyToAdd;
        const updatedPrice = updateExistingPrices && unitPriceNum > 0 ? unitPriceNum : existing.unit_price;

        // 1. Atualizar saldo e preço do item vinculado no estoque
        const { error: updErr } = await supabase
          .from('inventory')
          .update({ quantity: newQty, unit_price: updatedPrice })
          .eq('id', existing.id);

        if (updErr) throw updErr;

        existing.quantity = newQty;
        existing.unit_price = updatedPrice;

        // 2. Registrar na tabela inventory_entries
        const newEntryPayload = {
          date: xmlEntryDate,
          supplier: selectedSupplier.name,
          item_code: existing.code,
          item_name: existing.name,
          quantity: qtyToAdd,
          invoice_number: nfUpper,
          user_name: profile?.full_name || 'Usuário do Sistema',
          created_at: new Date().toISOString()
        };

        const { error: insertEntryErr } = await supabase
          .from('inventory_entries')
          .insert([newEntryPayload]);

        if (insertEntryErr) throw insertEntryErr;

        // 3. Registrar log de auditoria no histórico do estoque
        const auditLog = {
          item_id: existing.id,
          item_code: existing.code,
          item_name: existing.name,
          type: 'entrada',
          quantity: qtyToAdd,
          reason: `IMPORTAÇÃO XML ${nfUpper} | FORN: ${selectedSupplier.name} (SKU NF: ${row.xmlCode})`,
          location: existing.location,
          user_name: profile?.full_name || 'Usuário do Sistema',
          created_at: new Date().toISOString()
        };

        const { error: historyErr } = await supabase
          .from('inventory_history')
          .insert([auditLog]);

        if (historyErr) {
          console.error('[MaterialEntries] Failed recording history:', historyErr);
        }

        totalUnitsAdded += qtyToAdd;
      }

      setSuccess(
        `XML da ${nfUpper} importado com sucesso! ${activeItems.length} item(ns) vinculado(s) e +${totalUnitsAdded} unidade(s) geradas no saldo do estoque.`
      );
      setShowForm(false);
      await fetchData();
      setTimeout(() => setSuccess(null), 7000);
    } catch (err: any) {
      console.error('[MaterialEntries] XML import launch error:', err);
      setError(err.message || 'Erro ao processar entrada de XML no estoque.');
    } finally {
      setLaunching(false);
    }
  };

  const handleManualLaunch = async (e: React.FormEvent) => {
    e.preventDefault();
    setLaunching(true);
    setError(null);
    setSuccess(null);

    const nfUpper = invoiceNumber.trim().toUpperCase();
    const qtyNum = Number(quantity);

    if (!nfUpper) {
      setError('O número da Nota Fiscal é obrigatório.');
      setLaunching(false);
      return;
    }

    if (!selectedSupplierId) {
      setError('Por favor, selecione um Fornecedor cadastrado da lista.');
      setLaunching(false);
      return;
    }

    if (!selectedItemId) {
      setError('Por favor, pesquise e selecione um Item do catálogo.');
      setLaunching(false);
      return;
    }

    if (qtyNum <= 0) {
      setError('A quantidade deve ser maior do que zero.');
      setLaunching(false);
      return;
    }

    try {
      const supplierObj = suppliers.find(s => s.id === selectedSupplierId);
      const itemObj = items.find(i => i.id === selectedItemId);

      if (!supplierObj || !itemObj) {
        throw new Error('Fornecedor ou Item selecionados não existem no banco de dados.');
      }

      const newEntryPayload = {
        date: entryDate,
        supplier: supplierObj.name,
        item_code: itemObj.code,
        item_name: itemObj.name,
        quantity: qtyNum,
        invoice_number: nfUpper,
        user_name: profile?.full_name || 'Usuário do Sistema',
        created_at: new Date().toISOString()
      };

      const { error: insertEntryErr } = await supabase
        .from('inventory_entries')
        .insert([newEntryPayload]);
      
      if (insertEntryErr) throw insertEntryErr;

      const newQty = itemObj.quantity + qtyNum;
      const { error: updateInvErr } = await supabase
        .from('inventory')
        .update({ quantity: newQty })
        .eq('id', itemObj.id);
      
      if (updateInvErr) throw updateInvErr;

      const auditLog = {
        item_id: itemObj.id,
        item_code: itemObj.code,
        item_name: itemObj.name,
        type: 'entrada',
        quantity: qtyNum,
        reason: `COMPRA NF ${nfUpper} | FORN: ${supplierObj.name}`,
        location: itemObj.location,
        user_name: profile?.full_name || 'Usuário do Sistema',
        created_at: new Date().toISOString()
      };

      const { error: historyErr } = await supabase
        .from('inventory_history')
        .insert([auditLog]);

      if (historyErr) console.error('[MaterialEntries] Failed and skipped recording history:', historyErr);

      setSuccess(`Lançamento realizado com sucesso! Foram adicionadas ${qtyNum} unidades de "${itemObj.name}" ao estoque.`);
      setShowForm(false);
      fetchData();
      setTimeout(() => setSuccess(null), 5000);
    } catch (err: any) {
      console.error('[MaterialEntries] Save launch error:', err);
      setError(err.message || 'Erro ao processar lançamento de mercadorias.');
    } finally {
      setLaunching(false);
    }
  };

  const filteredEntries = entries.filter(ent => {
    if (!listSearch) return true;
    const s = listSearch.toLowerCase();
    return (
      ent.item_code.toLowerCase().includes(s) ||
      ent.item_name.toLowerCase().includes(s) ||
      ent.supplier.toLowerCase().includes(s) ||
      ent.invoice_number.toLowerCase().includes(s)
    );
  });

  const duplicateNfWarning = xmlInvoiceNumber.trim()
    ? entries.some(e => e.invoice_number.trim().toUpperCase() === xmlInvoiceNumber.trim().toUpperCase())
    : false;

  const selectedXmlItems = xmlMappedItems.filter(i => i.included);
  const selectedXmlCount = selectedXmlItems.length;
  const unlinkedXmlCount = selectedXmlItems.filter(i => !i.targetInventoryId).length;
  const totalXmlUnitsToEnter = selectedXmlItems.reduce((sum, i) => sum + (Number(i.entryQuantity) || 0), 0);
  const canConfirmXml = Boolean(parsedXml && xmlSelectedSupplierId && selectedXmlCount > 0 && unlinkedXmlCount === 0);

  return (
    <div className="space-y-6 animate-in slide-in-from-bottom-2 duration-500">
      
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h2 className="text-3xl font-black italic tracking-tighter text-[#141714] dark:text-white uppercase flex items-center gap-2">
            <FileSpreadsheet className="text-[#4d6600] dark:text-[#caf300]" size={28} /> Entrada de Materiais
          </h2>
          <p className="text-[#4a5142] dark:text-[#c5c9ac] font-['JetBrains_Mono'] text-xs uppercase tracking-widest">Lançamentos de Nota Fiscal (XML ou Manual) e entrada física de peças compradas</p>
        </div>
        
        <button 
          onClick={handleOpenForm}
          className="bg-[#caf300] text-[#121414] px-6 py-3 font-black text-xs tracking-widest flex items-center gap-2 hover:brightness-110 shadow-lg rounded-xl cursor-pointer"
        >
          <Plus size={16} /> REGISTRAR ENTRADA FISCAL (NF)
        </button>
      </div>

      {/* Success Alert */}
      {success && (
        <div className="bg-emerald-50 dark:bg-emerald-950/80 border border-emerald-300 dark:border-emerald-500/50 p-4 rounded-xl text-emerald-700 dark:text-emerald-400 text-xs font-bold uppercase tracking-widest leading-relaxed flex items-center gap-2.5">
          <CheckCircle2 size={16} className="shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {/* Error Alert */}
      {error && !showForm && (
        <div className="bg-red-50 dark:bg-red-950/80 border border-red-300 dark:border-red-500/50 p-4 rounded-xl text-red-700 dark:text-red-400 text-xs font-bold uppercase tracking-widest">
          {error}
        </div>
      )}

      {/* Filters bar */}
      <div className="flex bg-white dark:bg-[#1e2020] border border-[#d4d8cd] dark:border-[#444932] p-4 rounded-2xl select-none shadow-sm dark:shadow-none">
        <div className="flex-1 flex items-center bg-[#f8f9f7] dark:bg-[#0c0f0f] border border-[#d4d8cd] dark:border-[#444932] rounded-xl px-4 py-2.5">
          <Search size={16} className="text-[#6b7361] dark:text-[#c5c9ac] mr-2" />
          <input
            type="text"
            placeholder="CONECTAR PESQUISA: DIGITE FORNECEDOR, SKU, DESCRIÇÃO OU NÚMERO DE NOTA FISCAL..."
            className="bg-transparent border-none focus:ring-0 text-xs font-bold font-['JetBrains_Mono'] text-[#141714] dark:text-[#e2e2e2] w-full placeholder-[#6b7361]/60 dark:placeholder-[#c5c9ac]/30 outline-none uppercase"
            value={listSearch}
            onChange={(e) => setListSearch(e.target.value)}
          />
          {listSearch && (
            <button onClick={() => setListSearch('')} className="text-[#6b7361] dark:text-[#c5c9ac] hover:text-[#141714] dark:hover:text-white transition-colors cursor-pointer">
              <X size={16} />
            </button>
          )}
        </div>
      </div>

      {/* Table List of entries */}
      <div className="bg-white dark:bg-[#1e2020] border border-[#d4d8cd] dark:border-[#444932] rounded-2xl overflow-hidden shadow-sm dark:shadow-xl animate-fade-in">
        <div className="p-4 border-b border-[#d4d8cd] dark:border-[#444932] bg-[#eaede7] dark:bg-[#282a2b] flex items-center justify-between">
          <span className="text-xs font-black uppercase text-[#4d6600] dark:text-[#caf300] font-['JetBrains_Mono'] tracking-widest">
            HISTÓRICO DE ENTRADAS DE NOTAS FISCAIS
          </span>
          <span className="text-[10px] text-[#4a5142] dark:text-[#c5c9ac] font-['JetBrains_Mono']">
            Exibindo {filteredEntries.length} lançamentos
          </span>
        </div>

        <div className="overflow-x-auto">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-20 gap-3 text-[#4a5142] dark:text-[#c5c9ac] font-['JetBrains_Mono'] text-xs uppercase animate-pulse">
              <Loader2 className="animate-spin text-[#4d6600] dark:text-[#caf300]" size={36} />
              <span>Carregando histórico de notas fiscais...</span>
            </div>
          ) : filteredEntries.length === 0 ? (
            <div className="py-20 text-center text-xs text-[#6b7361] dark:text-[#c5c9ac] font-['JetBrains_Mono'] uppercase">
              Sem dados para exibir para os filtros escolhidos.
            </div>
          ) : (
            <table className="w-full text-left">
              <thead>
                <tr className="bg-[#e2e5de] dark:bg-[#333535] text-[#4a5142] dark:text-[#c5c9ac] text-[10px] uppercase font-bold tracking-widest border-b border-[#d4d8cd] dark:border-[#444932]">
                  <th className="px-6 py-4">Data NF</th>
                  <th className="px-6 py-4">Nota Fiscal / NF</th>
                  <th className="px-6 py-4">Fornecedor</th>
                  <th className="px-6 py-4">Cód. SKU</th>
                  <th className="px-6 py-4">Peça / Insumo</th>
                  <th className="px-6 py-4 text-center">Quantidade</th>
                  <th className="px-6 py-4 text-right">Lançado Por</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#d4d8cd] dark:divide-[#444932]">
                {filteredEntries.map((ent) => (
                  <tr key={ent.id} className="hover:bg-[#f1f3ef] dark:hover:bg-[#282a2b]/30 text-xs font-['JetBrains_Mono'] transition-colors">
                    <td className="px-6 py-4 text-[#6b7361] dark:text-gray-400">
                      {ent.date ? new Date(ent.date + 'T00:00:00').toLocaleDateString('pt-BR') : '—'}
                    </td>
                    <td className="px-6 py-4 font-black text-[#141714] dark:text-white">{ent.invoice_number}</td>
                    <td className="px-6 py-4 text-[#141714] dark:text-gray-300 font-sans font-semibold uppercase">{ent.supplier}</td>
                    <td className="px-6 py-4 font-bold text-[#4d6600] dark:text-[#caf300]">{ent.item_code}</td>
                    <td className="px-6 py-4 text-[#4a5142] dark:text-gray-300 uppercase font-sans font-medium">{ent.item_name}</td>
                    <td className="px-6 py-4 text-center">
                      <span className="bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-900 font-black px-2.5 py-0.5 rounded-full inline-flex items-center gap-1">
                        <ArrowUpRight size={10} /> +{ent.quantity} U
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right text-[#6b7361] dark:text-gray-400 font-medium font-sans uppercase">
                      {ent.user_name}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Modal para Registro de nova Entrada (XML NF-e ou Manual) */}
      {showForm && (
        <div className="fixed inset-0 bg-black/60 dark:bg-[#0c0f0f]/92 z-50 flex items-center justify-center p-3 sm:p-4 backdrop-blur-sm animate-fade-in">
          <div
            className={clsx(
              "bg-white dark:bg-[#1e2020] border-2 border-[#d4d8cd] dark:border-[#444932] w-full rounded-3xl overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200 flex flex-col max-h-[92vh] transition-all",
              entryMode === 'xml' ? "max-w-5xl" : "max-w-lg"
            )}
          >
            {/* Header Modal */}
            <div className="p-5 sm:p-6 border-b border-[#d4d8cd] dark:border-[#444932] bg-[#eaede7] dark:bg-[#282a2b] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <h3 className="font-black italic tracking-tighter uppercase text-xl text-[#4d6600] dark:text-[#caf300] flex items-center gap-2">
                <FileSpreadsheet size={20} />
                Lançar Nova Entrada de Materiais
              </h3>

              <div className="flex items-center gap-3">
                {/* Mode Toggle */}
                <div className="flex bg-[#e2e5de] dark:bg-[#121414] p-1 rounded-xl border border-[#d4d8cd] dark:border-[#444932] font-['JetBrains_Mono'] text-[10px] font-black tracking-wider">
                  <button
                    type="button"
                    onClick={() => { setEntryMode('xml'); setError(null); }}
                    className={clsx(
                      "px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all cursor-pointer",
                      entryMode === 'xml'
                        ? "bg-[#caf300] text-[#121414] shadow"
                        : "text-[#4a5142] dark:text-[#c5c9ac] hover:text-[#141714] dark:hover:text-white"
                    )}
                  >
                    <FileCode size={13} />
                    IMPORTAR XML (NF-E)
                  </button>
                  <button
                    type="button"
                    onClick={() => { setEntryMode('manual'); setError(null); }}
                    className={clsx(
                      "px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all cursor-pointer",
                      entryMode === 'manual'
                        ? "bg-[#caf300] text-[#121414] shadow"
                        : "text-[#4a5142] dark:text-[#c5c9ac] hover:text-[#141714] dark:hover:text-white"
                    )}
                  >
                    <FileText size={13} />
                    MANUAL
                  </button>
                </div>

                <button onClick={() => setShowForm(false)} className="text-[#4a5142] dark:text-[#c5c9ac] hover:text-[#141714] dark:hover:text-white transition-colors p-1 cursor-pointer">
                  <X size={20} />
                </button>
              </div>
            </div>

            {/* MODO 1: IMPORTAR XML DA NF-E */}
            {entryMode === 'xml' ? (
              <form onSubmit={handleXmlLaunch} className="flex flex-col flex-1 overflow-hidden">
                <div className="p-5 sm:p-6 space-y-5 overflow-y-auto flex-1">
                  {error && (
                    <div className="bg-red-50 dark:bg-red-500/10 border border-red-300 dark:border-red-500/50 p-4 rounded-xl text-red-700 dark:text-red-400 text-xs font-bold uppercase tracking-widest flex items-center gap-2">
                      <AlertTriangle size={16} className="shrink-0" />
                      <span>{error}</span>
                    </div>
                  )}

                  {!parsedXml ? (
                    <div
                      onDragOver={(e) => { e.preventDefault(); setIsDraggingXml(true); }}
                      onDragLeave={() => setIsDraggingXml(false)}
                      onDrop={handleXmlDrop}
                      onClick={() => xmlInputRef.current?.click()}
                      className={clsx(
                        "border-2 border-dashed rounded-2xl p-10 text-center cursor-pointer transition-all flex flex-col items-center justify-center gap-4",
                        isDraggingXml
                          ? "border-[#4d6600] dark:border-[#caf300] bg-[#caf300]/15 dark:bg-[#caf300]/10"
                          : "border-[#d4d8cd] dark:border-[#444932] bg-[#f8f9f7] dark:bg-[#121414]/70 hover:border-[#4d6600] dark:hover:border-[#caf300]/60 hover:bg-[#eaede7] dark:hover:bg-[#121414]"
                      )}
                    >
                      <input
                        ref={xmlInputRef}
                        type="file"
                        accept=".xml,text/xml,application/xml"
                        onChange={handleXmlFileChange}
                        className="hidden"
                      />
                      <div className="w-16 h-16 rounded-2xl bg-[#caf300]/20 dark:bg-[#caf300]/10 border border-[#a8ca00] dark:border-[#caf300]/30 flex items-center justify-center text-[#4d6600] dark:text-[#caf300]">
                        <Upload size={28} />
                      </div>
                      <div className="space-y-1.5">
                        <h4 className="text-sm font-black uppercase tracking-wider text-[#141714] dark:text-white">
                          Arraste o arquivo XML da NF-e aqui ou clique para selecionar
                        </h4>
                        <p className="text-xs text-[#4a5142] dark:text-[#c5c9ac] font-['JetBrains_Mono']">
                          O sistema lê fornecedor, número da NF, data e itens, verifica o cadastro e gera o saldo no estoque após confirmação.
                        </p>
                      </div>
                      <span className="px-4 py-2 rounded-xl bg-[#eaede7] dark:bg-[#282a2b] border border-[#d4d8cd] dark:border-[#444932] text-[10px] font-black uppercase tracking-widest text-[#4d6600] dark:text-[#caf300]">
                        SELECIONAR ARQUIVO .XML
                      </span>
                    </div>
                  ) : (
                    <>
                      {/* Barra do arquivo carregado */}
                      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#f8f9f7] dark:bg-[#121414] border border-[#a8ca00] dark:border-[#caf300]/40 p-3.5 rounded-xl">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-lg bg-[#caf300]/20 dark:bg-[#caf300]/10 border border-[#a8ca00] dark:border-[#caf300]/30 flex items-center justify-center text-[#4d6600] dark:text-[#caf300]">
                            <FileCode size={18} />
                          </div>
                          <div>
                            <div className="text-xs font-black text-[#141714] dark:text-white uppercase flex items-center gap-2">
                              <span>{xmlFileName}</span>
                              <span className="px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-500/30 text-[9px] font-['JetBrains_Mono']">
                                XML LIDO COM SUCESSO
                              </span>
                            </div>
                            {parsedXml.accessKey && (
                              <div className="text-[10px] text-[#6b7361] dark:text-[#8f9378] font-['JetBrains_Mono']">
                                Chave: {parsedXml.accessKey}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <div className="text-right">
                            <span className="text-[9px] font-bold text-[#6b7361] dark:text-[#8f9378] uppercase block font-['JetBrains_Mono']">VALOR TOTAL NF</span>
                            <span className="text-sm font-black text-[#4d6600] dark:text-[#caf300] font-['JetBrains_Mono']">
                              R$ {parsedXml.totalValue.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={resetXmlState}
                            className="px-3 py-1.5 rounded-lg bg-[#eaede7] dark:bg-[#282a2b] hover:bg-[#e2e5de] dark:hover:bg-[#333535] border border-[#d4d8cd] dark:border-[#444932] text-[10px] font-bold text-[#4a5142] dark:text-[#c5c9ac] uppercase flex items-center gap-1.5 cursor-pointer"
                          >
                            <RefreshCw size={12} /> Trocar XML
                          </button>
                        </div>
                      </div>

                      {duplicateNfWarning && (
                        <div className="bg-amber-50 dark:bg-amber-500/10 border border-amber-300 dark:border-amber-500/40 p-3 rounded-xl text-amber-800 dark:text-amber-300 text-[11px] font-bold flex items-center gap-2">
                          <AlertTriangle size={15} className="shrink-0 text-amber-600 dark:text-amber-400" />
                          <span>
                            Atenção: já existe um lançamento registrado com o número <strong className="font-mono">{xmlInvoiceNumber}</strong>. Confira para evitar entrada duplicada no estoque.
                          </span>
                        </div>
                      )}

                      {/* Cabeçalho da NF + Fornecedor */}
                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                        {/* Dados da NF */}
                        <div className="lg:col-span-4 bg-[#f8f9f7] dark:bg-[#121414] border border-[#d4d8cd] dark:border-[#444932] p-4 rounded-2xl space-y-3">
                          <div className="text-[10px] font-black uppercase tracking-widest text-[#4d6600] dark:text-[#caf300] font-['JetBrains_Mono']">
                            1. Dados da Nota Fiscal
                          </div>
                          <div className="grid grid-cols-2 lg:grid-cols-1 gap-3">
                            <div>
                              <label className="text-[9px] font-bold text-[#6b7361] dark:text-[#8f9378] uppercase block mb-1">
                                Data da Emissão <span className="text-red-500 dark:text-red-400">*</span>
                              </label>
                              <input
                                type="date"
                                required
                                className="auth-input rounded-xl font-['JetBrains_Mono'] text-xs"
                                value={xmlEntryDate}
                                onChange={(e) => setXmlEntryDate(e.target.value)}
                              />
                            </div>
                            <div>
                              <label className="text-[9px] font-bold text-[#6b7361] dark:text-[#8f9378] uppercase block mb-1">
                                Número da NF <span className="text-red-500 dark:text-red-400">*</span>
                              </label>
                              <input
                                type="text"
                                required
                                className="auth-input rounded-xl uppercase font-['JetBrains_Mono'] text-xs font-bold"
                                value={xmlInvoiceNumber}
                                onChange={(e) => setXmlInvoiceNumber(e.target.value)}
                              />
                            </div>
                          </div>
                        </div>

                        {/* Dados do Fornecedor */}
                        <div className={clsx(
                          "lg:col-span-8 p-4 rounded-2xl space-y-3 border",
                          xmlSelectedSupplierId
                            ? "bg-[#f8f9f7] dark:bg-[#121414] border-[#d4d8cd] dark:border-[#444932]"
                            : "bg-red-50 dark:bg-red-950/20 border-red-300 dark:border-red-500/60"
                        )}>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="text-[10px] font-black uppercase tracking-widest text-[#4d6600] dark:text-[#caf300] font-['JetBrains_Mono'] flex items-center gap-1.5">
                              <Building2 size={13} />
                              2. Fornecedor (Emitente do XML)
                            </div>

                            {xmlSelectedSupplierId ? (
                              <span className="px-2.5 py-1 rounded-lg bg-emerald-100 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-500/30 text-[9px] font-black font-['JetBrains_Mono'] flex items-center gap-1">
                                <CheckCircle2 size={11} />
                                {xmlSupplierFound ? 'FORNECEDOR LOCALIZADO NO CADASTRO' : 'FORNECEDOR SELECIONADO'}
                              </span>
                            ) : (
                              <span className="px-2.5 py-1 rounded-lg bg-red-100 dark:bg-red-500/15 text-red-700 dark:text-red-400 border border-red-300 dark:border-red-500/40 text-[9px] font-black font-['JetBrains_Mono'] flex items-center gap-1">
                                <AlertTriangle size={11} />
                                FORNECEDOR NÃO CADASTRADO — CADASTRO OBRIGATÓRIO
                              </span>
                            )}
                          </div>

                          {/* Alerta quando fornecedor não está cadastrado */}
                          {!xmlSelectedSupplierId && (
                            <div className="bg-white dark:bg-[#121414] border border-red-300 dark:border-red-500/40 p-3 rounded-xl space-y-2">
                              <p className="text-[11px] text-red-700 dark:text-red-300 font-bold leading-relaxed">
                                O fornecedor <span className="text-[#141714] dark:text-white">{parsedXml.supplier.name}</span> (CNPJ: <span className="font-mono text-[#141714] dark:text-white">{parsedXml.supplier.taxId || 'N/I'}</span>) não foi encontrado na base de fornecedores. Cadastre-o abaixo antes de confirmar a entrada ou selecione um fornecedor existente.
                              </p>
                              <div className="flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  onClick={() => setShowQuickSupplierForm(prev => !prev)}
                                  className="px-3 py-1.5 rounded-lg bg-[#caf300] text-[#121414] text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 hover:brightness-110 cursor-pointer"
                                >
                                  <UserPlus size={12} />
                                  {showQuickSupplierForm ? 'OCULTAR CADASTRO RÁPIDO' : 'CADASTRAR FORNECEDOR AGORA'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => { setShowForm(false); navigate('/fornecedores'); }}
                                  className="px-3 py-1.5 rounded-lg bg-[#eaede7] dark:bg-[#282a2b] border border-[#d4d8cd] dark:border-[#444932] text-[#4a5142] dark:text-[#c5c9ac] hover:text-[#141714] dark:hover:text-white text-[10px] font-bold uppercase tracking-wider cursor-pointer"
                                >
                                  IR PARA TELA DE FORNECEDORES
                                </button>
                              </div>
                            </div>
                          )}

                          {/* Formulário rápido para cadastrar o fornecedor do XML */}
                          {showQuickSupplierForm && !xmlSelectedSupplierId && (
                            <div className="bg-white dark:bg-[#1a1c1d] border border-[#a8ca00] dark:border-[#caf300]/40 p-3.5 rounded-xl space-y-3">
                              <div className="text-[10px] font-black uppercase tracking-widest text-[#4d6600] dark:text-[#caf300] font-['JetBrains_Mono']">
                                Novo Cadastro de Fornecedor (Dados do XML)
                              </div>
                              {quickSupError && (
                                <div className="p-2.5 rounded-lg bg-red-50 dark:bg-red-500/15 border border-red-300 dark:border-red-500/40 text-red-700 dark:text-red-400 text-[10px] font-bold uppercase">
                                  {quickSupError}
                                </div>
                              )}
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                <div>
                                  <label className="text-[9px] font-bold text-[#6b7361] dark:text-[#8f9378] uppercase block mb-1">Razão Social *</label>
                                  <input
                                    type="text"
                                    value={quickSupName}
                                    onChange={(e) => setQuickSupName(e.target.value)}
                                    className="w-full bg-[#f8f9f7] dark:bg-[#0c0f0f] border border-[#d4d8cd] dark:border-[#444932] rounded-lg px-2.5 py-2 text-xs font-bold text-[#141714] dark:text-white uppercase focus:border-[#4d6600] dark:focus:border-[#caf300] outline-none"
                                  />
                                </div>
                                <div>
                                  <label className="text-[9px] font-bold text-[#6b7361] dark:text-[#8f9378] uppercase block mb-1">CNPJ *</label>
                                  <input
                                    type="text"
                                    value={quickSupTaxId}
                                    onChange={(e) => setQuickSupTaxId(maskCNPJ(e.target.value))}
                                    placeholder="00.000.000/0001-00"
                                    className="w-full bg-[#f8f9f7] dark:bg-[#0c0f0f] border border-[#d4d8cd] dark:border-[#444932] rounded-lg px-2.5 py-2 text-xs font-bold font-['JetBrains_Mono'] text-[#141714] dark:text-white focus:border-[#4d6600] dark:focus:border-[#caf300] outline-none"
                                  />
                                </div>
                                <div>
                                  <label className="text-[9px] font-bold text-[#6b7361] dark:text-[#8f9378] uppercase block mb-1">Telefone</label>
                                  <input
                                    type="text"
                                    value={quickSupPhone}
                                    onChange={(e) => setQuickSupPhone(maskPhone(e.target.value))}
                                    placeholder="(11) 94002-8922"
                                    className="w-full bg-[#f8f9f7] dark:bg-[#0c0f0f] border border-[#d4d8cd] dark:border-[#444932] rounded-lg px-2.5 py-2 text-xs font-bold font-['JetBrains_Mono'] text-[#141714] dark:text-white focus:border-[#4d6600] dark:focus:border-[#caf300] outline-none"
                                  />
                                </div>
                                <div>
                                  <label className="text-[9px] font-bold text-[#6b7361] dark:text-[#8f9378] uppercase block mb-1">E-mail</label>
                                  <input
                                    type="email"
                                    value={quickSupEmail}
                                    onChange={(e) => setQuickSupEmail(e.target.value)}
                                    placeholder="contato@fornecedor.com.br"
                                    className="w-full bg-[#f8f9f7] dark:bg-[#0c0f0f] border border-[#d4d8cd] dark:border-[#444932] rounded-lg px-2.5 py-2 text-xs text-[#141714] dark:text-white focus:border-[#4d6600] dark:focus:border-[#caf300] outline-none"
                                  />
                                </div>
                              </div>
                              <div className="flex justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => setShowQuickSupplierForm(false)}
                                  className="px-3 py-1.5 rounded-lg border border-[#d4d8cd] dark:border-[#444932] text-[#4a5142] dark:text-[#c5c9ac] text-[10px] font-bold uppercase cursor-pointer"
                                >
                                  Fechar
                                </button>
                                <button
                                  type="button"
                                  disabled={savingQuickSupplier}
                                  onClick={handleSaveQuickSupplier}
                                  className="px-4 py-1.5 rounded-lg bg-emerald-600 dark:bg-emerald-500 hover:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-[#121414] text-[10px] font-black uppercase flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                                >
                                  {savingQuickSupplier ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} />}
                                  SALVAR FORNECEDOR NO BANCO
                                </button>
                              </div>
                            </div>
                          )}

                          {/* Seleção de fornecedor já cadastrado */}
                          <div>
                            <label className="text-[9px] font-bold text-[#6b7361] dark:text-[#8f9378] uppercase block mb-1">
                              Fornecedor Cadastrado Vinculado
                            </label>
                            <select
                              value={xmlSelectedSupplierId}
                              onChange={(e) => setXmlSelectedSupplierId(e.target.value)}
                              className="w-full bg-white dark:bg-[#0c0f0f] border border-[#d4d8cd] dark:border-[#444932] rounded-xl px-3 py-2.5 text-xs font-bold text-[#141714] dark:text-white focus:border-[#4d6600] dark:focus:border-[#caf300] outline-none uppercase"
                            >
                              <option value="">-- Selecione um fornecedor cadastrado --</option>
                              {suppliers.map(s => (
                                <option key={s.id} value={s.id}>
                                  {s.name} (CNPJ: {s.tax_id})
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      </div>

                      {/* Lista de Itens do XML */}
                      <div className="bg-[#f8f9f7] dark:bg-[#121414] border border-[#d4d8cd] dark:border-[#444932] p-4 rounded-2xl space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="text-[10px] font-black uppercase tracking-widest text-[#4d6600] dark:text-[#caf300] font-['JetBrains_Mono'] flex items-center gap-1.5">
                              <Boxes size={14} />
                              3. Vínculo dos Itens da Nota Fiscal ao Estoque ({selectedXmlCount}/{xmlMappedItems.length})
                            </div>
                            <p className="text-[10px] text-[#6b7361] dark:text-[#8f9378]">
                              Itens com o mesmo SKU são vinculados automaticamente. Caso o SKU da NF não exista no catálogo, selecione o SKU existente correspondente no estoque.
                            </p>
                          </div>

                          <label className="flex items-center gap-2 text-[10px] font-bold text-[#4a5142] dark:text-[#c5c9ac] cursor-pointer select-none bg-white dark:bg-[#1e2020] px-3 py-1.5 rounded-xl border border-[#d4d8cd] dark:border-[#444932]">
                            <input
                              type="checkbox"
                              checked={updateExistingPrices}
                              onChange={(e) => setUpdateExistingPrices(e.target.checked)}
                              className="rounded border-[#d4d8cd] dark:border-[#444932] bg-[#f8f9f7] dark:bg-[#0c0f0f] text-[#4d6600] dark:text-[#caf300] focus:ring-0"
                            />
                            Atualizar preço unitário no estoque com o valor da NF
                          </label>
                        </div>

                        {unlinkedXmlCount > 0 && (
                          <div className="bg-amber-50 dark:bg-amber-500/10 border border-amber-300 dark:border-amber-500/40 p-3 rounded-xl text-amber-800 dark:text-amber-300 text-[11px] font-bold flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <AlertTriangle size={15} className="shrink-0 text-amber-600 dark:text-amber-400" />
                              <span>
                                {unlinkedXmlCount} item(ns) do XML não possuem o mesmo SKU cadastrado no estoque. Selecione um SKU existente para cada item pendente abaixo.
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => { setShowForm(false); navigate('/estoque'); }}
                              className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#1e2020] border border-amber-300 dark:border-amber-500/40 text-amber-800 dark:text-amber-300 hover:text-[#141714] dark:hover:text-white text-[10px] font-black uppercase cursor-pointer"
                            >
                              CADASTRAR NOVO SKU NO ESTOQUE
                            </button>
                          </div>
                        )}

                        <div className="space-y-3">
                          {xmlMappedItems.map((row) => {
                            const linkedItem = row.targetInventoryId
                              ? items.find(i => i.id === row.targetInventoryId) || null
                              : null;
                            const resultingBalance = linkedItem
                              ? Number(linkedItem.quantity) + (Number(row.entryQuantity) || 0)
                              : 0;
                            const needsLink = row.included && !row.targetInventoryId;

                            const matchingInventory = items.filter(inv => {
                              if (!row.skuSearchQuery) return true;
                              const q = row.skuSearchQuery.toLowerCase();
                              return (
                                inv.code.toLowerCase().includes(q) ||
                                inv.name.toLowerCase().includes(q)
                              );
                            });

                            return (
                              <div
                                key={row.lineNumber}
                                className={clsx(
                                  "p-3.5 rounded-xl border transition-all space-y-3",
                                  !row.included
                                    ? "bg-[#eaede7] dark:bg-[#151717] border-[#d4d8cd] dark:border-[#2c2f24] opacity-55"
                                    : needsLink
                                    ? "bg-amber-50/70 dark:bg-amber-950/15 border-amber-400 dark:border-amber-500/60"
                                    : "bg-white dark:bg-[#1e2020] border-[#d4d8cd] dark:border-[#444932]"
                                )}
                              >
                                {/* Linha Superior */}
                                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2">
                                  <div className="flex items-start gap-3 flex-1">
                                    <input
                                      type="checkbox"
                                      checked={row.included}
                                      onChange={(e) => updateMappedItem(row.lineNumber, { included: e.target.checked })}
                                      className="mt-1 rounded border-[#d4d8cd] dark:border-[#444932] bg-[#f8f9f7] dark:bg-[#0c0f0f] text-[#4d6600] dark:text-[#caf300] focus:ring-0 cursor-pointer"
                                    />
                                    <div className="space-y-0.5">
                                      <div className="flex flex-wrap items-center gap-2">
                                        <span className="text-[10px] font-['JetBrains_Mono'] font-black px-2 py-0.5 rounded bg-[#eaede7] dark:bg-[#0c0f0f] border border-[#d4d8cd] dark:border-[#444932] text-[#4d6600] dark:text-[#caf300]">
                                          #{row.lineNumber} • SKU NF: {row.xmlCode}
                                        </span>
                                        <span className="text-xs font-bold text-[#141714] dark:text-white uppercase">
                                          {row.xmlDescription}
                                        </span>
                                      </div>
                                      <div className="text-[10px] text-[#6b7361] dark:text-[#8f9378] font-['JetBrains_Mono'] flex flex-wrap gap-3">
                                        <span>UN: {row.xmlUnit}</span>
                                        {row.ncm && <span>NCM: {row.ncm}</span>}
                                        {row.cfop && <span>CFOP: {row.cfop}</span>}
                                        <span>NF Qtd: {row.xmlQuantity}</span>
                                        <span>Unit: R$ {row.xmlUnitPrice.toFixed(2)}</span>
                                        <span className="text-[#4a5142] dark:text-[#c5c9ac] font-bold">Total: R$ {row.xmlTotalPrice.toFixed(2)}</span>
                                      </div>
                                    </div>
                                  </div>

                                  {row.included && (
                                    <div className="shrink-0">
                                      {row.matchedByExactSku && linkedItem ? (
                                        <span className="px-2.5 py-1 rounded-lg bg-emerald-100 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-500/30 text-[9px] font-black font-['JetBrains_Mono'] inline-flex items-center gap-1">
                                          <CheckCircle2 size={11} /> SKU LOCALIZADO NO ESTOQUE
                                        </span>
                                      ) : linkedItem ? (
                                        <span className="px-2.5 py-1 rounded-lg bg-[#caf300]/20 dark:bg-[#caf300]/15 text-[#4d6600] dark:text-[#caf300] border border-[#a8ca00] dark:border-[#caf300]/30 text-[9px] font-black font-['JetBrains_Mono'] inline-flex items-center gap-1">
                                          <Link2 size={11} /> VINCULADO AO SKU {linkedItem.code}
                                        </span>
                                      ) : (
                                        <span className="px-2.5 py-1 rounded-lg bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-400 border border-amber-300 dark:border-amber-500/40 text-[9px] font-black font-['JetBrains_Mono'] inline-flex items-center gap-1">
                                          <AlertTriangle size={11} /> SKU NÃO ENCONTRADO — SELECIONE UM SKU EXISTENTE
                                        </span>
                                      )}
                                    </div>
                                  )}
                                </div>

                                {/* Linha Inferior: Busca/Seleção de SKU Existente no Estoque */}
                                {row.included && (
                                  <div className="pt-2.5 border-t border-[#d4d8cd] dark:border-[#444932]/50 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                                    <div className="sm:col-span-7 relative">
                                      <label className="text-[9px] font-bold text-[#6b7361] dark:text-[#8f9378] uppercase block mb-1">
                                        {row.matchedByExactSku
                                          ? 'SKU Vinculado no Estoque'
                                          : 'Selecionar SKU Existente no Estoque para Vincular *'}
                                      </label>
                                      <div className="relative">
                                        <input
                                          type="text"
                                          placeholder="PESQUISE POR CÓDIGO SKU OU DESCRIÇÃO NO ESTOQUE..."
                                          value={row.skuSearchQuery}
                                          onFocus={() => updateMappedItem(row.lineNumber, { skuDropdownOpen: true })}
                                          onChange={(e) => {
                                            updateMappedItem(row.lineNumber, {
                                              skuSearchQuery: e.target.value,
                                              targetInventoryId: '',
                                              matchedByExactSku: false,
                                              skuDropdownOpen: true
                                            });
                                          }}
                                          className={clsx(
                                            "w-full bg-[#f8f9f7] dark:bg-[#0c0f0f] border rounded-xl px-3 py-2 text-xs font-bold text-[#141714] dark:text-white uppercase outline-none pr-8",
                                            needsLink
                                              ? "border-amber-500 focus:border-[#4d6600] dark:focus:border-[#caf300]"
                                              : "border-[#d4d8cd] dark:border-[#444932] focus:border-[#4d6600] dark:focus:border-[#caf300]"
                                          )}
                                        />
                                        {(row.skuSearchQuery || row.targetInventoryId) && (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              updateMappedItem(row.lineNumber, {
                                                skuSearchQuery: '',
                                                targetInventoryId: '',
                                                matchedByExactSku: false,
                                                skuDropdownOpen: true
                                              })
                                            }
                                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6b7361] dark:text-gray-500 hover:text-[#141714] dark:hover:text-white cursor-pointer"
                                            title="Alterar vínculo de SKU"
                                          >
                                            <X size={14} />
                                          </button>
                                        )}
                                      </div>

                                      {row.skuDropdownOpen && (
                                        <div className="absolute z-50 left-0 right-0 mt-1 bg-white dark:bg-[#121414] border border-[#d4d8cd] dark:border-[#444932] rounded-xl max-h-44 overflow-y-auto shadow-2xl divide-y divide-[#d4d8cd] dark:divide-[#444932]/40">
                                          {matchingInventory.length > 0 ? (
                                            matchingInventory.map(inv => (
                                              <button
                                                key={inv.id}
                                                type="button"
                                                onClick={() =>
                                                  updateMappedItem(row.lineNumber, {
                                                    targetInventoryId: inv.id,
                                                    skuSearchQuery: `[${inv.code}] ${inv.name}`,
                                                    skuDropdownOpen: false,
                                                    matchedByExactSku: inv.code.trim().toUpperCase() === row.xmlCode.trim().toUpperCase()
                                                  })
                                                }
                                                className="w-full text-left px-3.5 py-2 text-xs text-[#141714] dark:text-[#e2e2e2] uppercase hover:bg-[#eaede7] dark:hover:bg-[#282a2b] transition-colors flex justify-between items-center gap-2 cursor-pointer"
                                              >
                                                <div className="flex flex-col min-w-0">
                                                  <span className="font-['JetBrains_Mono'] font-extrabold text-[#4d6600] dark:text-[#caf300]">
                                                    {inv.code}
                                                  </span>
                                                  <span className="text-[11px] text-[#4a5142] dark:text-gray-300 truncate">{inv.name}</span>
                                                </div>
                                                <span className="bg-[#f8f9f7] dark:bg-[#0c0f0f] border border-[#d4d8cd] dark:border-[#444932] text-[9px] text-[#4a5142] dark:text-[#c5c9ac] px-2 py-0.5 rounded font-bold shrink-0">
                                                  Saldo: {inv.quantity} U
                                                </span>
                                              </button>
                                            ))
                                          ) : (
                                            <div className="p-3 text-[10px] text-amber-700 dark:text-amber-300 font-bold uppercase text-center">
                                              Nenhum SKU encontrado no estoque para esta busca.
                                            </div>
                                          )}
                                        </div>
                                      )}
                                    </div>

                                    <div className="sm:col-span-2">
                                      <label className="text-[9px] font-bold text-[#6b7361] dark:text-[#8f9378] uppercase block mb-1">
                                        Qtd. Entrada
                                      </label>
                                      <input
                                        type="number"
                                        min="0.01"
                                        step="any"
                                        value={row.entryQuantity}
                                        onChange={(e) => updateMappedItem(row.lineNumber, { entryQuantity: Number(e.target.value) })}
                                        className="w-full bg-[#f8f9f7] dark:bg-[#0c0f0f] border border-[#d4d8cd] dark:border-[#444932] rounded-xl px-2.5 py-2 text-xs font-black font-['JetBrains_Mono'] text-[#141714] dark:text-white focus:border-[#4d6600] dark:focus:border-[#caf300] outline-none"
                                      />
                                    </div>

                                    <div className="sm:col-span-3 flex items-center justify-between bg-[#f8f9f7] dark:bg-[#0c0f0f] border border-[#d4d8cd] dark:border-[#444932] rounded-xl px-3 py-2">
                                      <div>
                                        <span className="text-[8px] font-bold text-[#6b7361] dark:text-[#8f9378] uppercase block font-['JetBrains_Mono']">
                                          SALDO APÓS ENTRADA
                                        </span>
                                        {linkedItem ? (
                                          <span className="text-xs font-black text-emerald-700 dark:text-emerald-400 font-['JetBrains_Mono']">
                                            {linkedItem.quantity} → {resultingBalance} U
                                          </span>
                                        ) : (
                                          <span className="text-[10px] font-bold text-amber-700 dark:text-amber-400 font-['JetBrains_Mono']">
                                            AGUARDANDO VÍNCULO
                                          </span>
                                        )}
                                      </div>
                                      {linkedItem ? (
                                        <Check size={14} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                                      ) : (
                                        <AlertTriangle size={14} className="text-amber-600 dark:text-amber-400 shrink-0" />
                                      )}
                                    </div>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </>
                  )}
                </div>

                {/* Footer do Modal XML */}
                <div className="p-5 border-t border-[#d4d8cd] dark:border-[#444932] bg-[#eaede7] dark:bg-[#121414] flex flex-wrap items-center justify-between gap-4">
                  <div className="text-xs font-['JetBrains_Mono'] text-[#4a5142] dark:text-[#c5c9ac]">
                    {parsedXml ? (
                      !xmlSelectedSupplierId ? (
                        <span className="text-red-600 dark:text-red-400 font-bold">
                          Cadastre ou selecione o fornecedor para liberar a confirmação.
                        </span>
                      ) : unlinkedXmlCount > 0 ? (
                        <span className="text-amber-700 dark:text-amber-400 font-bold">
                          Vincule os {unlinkedXmlCount} item(ns) pendente(s) a um SKU existente para confirmar.
                        </span>
                      ) : (
                        <span>
                          Resumo: <strong className="text-[#141714] dark:text-white">{selectedXmlCount} item(ns)</strong> vinculado(s) •{' '}
                          <strong className="text-[#4d6600] dark:text-[#caf300]">+{totalXmlUnitsToEnter} unidade(s)</strong> no saldo do estoque
                        </span>
                      )
                    ) : (
                      <span>Aguardando envio do arquivo XML da Nota Fiscal</span>
                    )}
                  </div>

                  <div className="flex gap-3 w-full sm:w-auto">
                    <button
                      type="button"
                      onClick={() => setShowForm(false)}
                      className="flex-1 sm:flex-initial px-6 py-3 border border-[#d4d8cd] dark:border-[#444932] text-[#4a5142] dark:text-[#c5c9ac] font-bold text-xs tracking-widest rounded-xl hover:bg-[#dfe3da] dark:hover:bg-[#333535] transition-all cursor-pointer"
                    >
                      CANCELAR
                    </button>
                    <button
                      type="submit"
                      disabled={launching || !canConfirmXml}
                      className="flex-1 sm:flex-initial px-6 py-3 bg-[#caf300] text-[#121414] font-black text-xs tracking-widest rounded-xl hover:brightness-110 shadow-lg flex items-center justify-center gap-2 transition-all disabled:opacity-40 cursor-pointer"
                    >
                      {launching ? (
                        <>
                          <Loader2 className="animate-spin" size={14} />
                          <span>GERANDO SALDO NO ESTOQUE...</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 size={15} />
                          <span>CONFIRMAR ENTRADA E GERAR SALDO</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </form>
            ) : (
              /* MODO 2: LANÇAMENTO MANUAL */
              <form onSubmit={handleManualLaunch} className="p-8 space-y-5 max-h-[80vh] overflow-y-auto">
                {error && (
                  <div className="bg-red-50 dark:bg-red-500/10 border border-red-300 dark:border-red-500/50 p-4 rounded-xl text-red-700 dark:text-red-400 text-xs font-bold uppercase tracking-widest">
                    {error}
                  </div>
                )}

                <div className="space-y-4">
                  {/* Dates & NF Number */}
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-[10px] font-bold text-[#6b7361] dark:text-[#8f9378] tracking-widest uppercase block mb-1.5">
                        Data da Emissão / NF <span className="text-red-500 dark:text-red-400">*</span>
                      </label>
                      <input
                        type="date"
                        required
                        className="auth-input rounded-xl text-center font-['JetBrains_Mono'] focus:border-[#4d6600] dark:focus:border-[#caf300] outline-none text-xs"
                        value={entryDate}
                        onChange={(e) => setEntryDate(e.target.value)}
                      />
                    </div>

                    <div>
                      <label className="text-[10px] font-bold text-[#6b7361] dark:text-[#8f9378] tracking-widest uppercase block mb-1.5">
                        Número da Nota Fiscal (NF) <span className="text-red-500 dark:text-red-400">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        className="auth-input rounded-xl uppercase font-['JetBrains_Mono'] focus:border-[#4d6600] dark:focus:border-[#caf300] outline-none text-xs"
                        placeholder="Ex: NF-12049"
                        value={invoiceNumber}
                        onChange={(e) => setInvoiceNumber(e.target.value)}
                      />
                    </div>
                  </div>

                  {/* Searchable Required Supplier */}
                  <div className="relative">
                    <label className="text-[10px] font-bold text-[#6b7361] dark:text-[#8f9378] tracking-widest uppercase block mb-1.5">
                      Fornecedor (Buscar no Cadastro) <span className="text-red-500 dark:text-red-400">*</span>
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        required
                        placeholder="DIGITE PARTE DO NOME DO FORNECEDOR..."
                        className="auth-input rounded-xl uppercase font-bold text-xs pr-10"
                        value={supplierQuery}
                        onChange={(e) => {
                          setSupplierQuery(e.target.value);
                          setSelectedSupplierId('');
                          setSupplierDropdownOpen(true);
                        }}
                        onFocus={() => setSupplierDropdownOpen(true)}
                      />
                      {supplierQuery && (
                        <button 
                          type="button" 
                          onClick={() => { setSupplierQuery(''); setSelectedSupplierId(''); }}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6b7361] dark:text-gray-500 hover:text-[#141714] dark:hover:text-white cursor-pointer"
                        >
                          <X size={14} />
                        </button>
                      )}
                    </div>

                    {supplierDropdownOpen && filteredSuppliersInput.length > 0 && (
                      <div className="absolute z-50 left-0 right-0 mt-1.5 bg-white dark:bg-[#121414] border border-[#d4d8cd] dark:border-[#444932] rounded-xl max-h-40 overflow-y-auto shadow-2xl divide-y divide-[#d4d8cd] dark:divide-[#444932]/40">
                        {filteredSuppliersInput.map(s => (
                          <button
                            key={s.id}
                            type="button"
                            className="w-full text-left px-4 py-2.5 text-xs text-[#141714] dark:text-[#e2e2e2] uppercase hover:bg-[#eaede7] dark:hover:bg-[#282a2b] transition-colors focus:outline-none flex justify-between items-center font-bold cursor-pointer"
                            onClick={() => handleSelectSupplier(s)}
                          >
                            <span>{s.name}</span>
                            <span className="text-[9px] font-['JetBrains_Mono'] text-[#6b7361] dark:text-gray-400 font-medium">CNPJ: {s.tax_id}</span>
                          </button>
                        ))}
                      </div>
                    )}

                    {supplierDropdownOpen && filteredSuppliersInput.length === 0 && (
                      <div className="absolute z-50 left-0 right-0 mt-1.5 bg-white dark:bg-[#121414] border border-red-300 dark:border-red-500/40 rounded-xl p-3 text-[10px] text-red-700 dark:text-red-400 font-bold uppercase text-center tracking-wider">
                        ⚠️ Nenhum fornecedor cadastrado com este nome! Cadastre no menu Fornecedores primeiro.
                      </div>
                    )}
                  </div>

                  {/* Searchable SKU/Description Item */}
                  <div className="relative">
                    <label className="text-[10px] font-bold text-[#6b7361] dark:text-[#8f9378] tracking-widest uppercase block mb-1.5">
                      Procurar SKU ou Descrição no Catálogo <span className="text-red-500 dark:text-red-400">*</span>
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        required
                        placeholder="PESQUISE EXEMPLO: FIL-H10 OU PNEU..."
                        className="auth-input rounded-xl uppercase font-bold text-xs pr-10"
                        value={itemQuery}
                        onChange={(e) => {
                          setItemQuery(e.target.value);
                          setSelectedItemId('');
                          setItemDropdownOpen(true);
                        }}
                        onFocus={() => setItemDropdownOpen(true)}
                      />
                      {itemQuery && (
                        <button 
                          type="button" 
                          onClick={() => { setItemQuery(''); setSelectedItemId(''); }}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6b7361] dark:text-gray-500 hover:text-[#141714] dark:hover:text-white cursor-pointer"
                        >
                          <X size={14} />
                        </button>
                      )}
                    </div>

                    {itemDropdownOpen && filteredItemsInput.length > 0 && (
                      <div className="absolute z-50 left-0 right-0 mt-1.5 bg-white dark:bg-[#121414] border border-[#d4d8cd] dark:border-[#444932] rounded-xl max-h-44 overflow-y-auto shadow-2xl divide-y divide-[#d4d8cd] dark:divide-[#444932]/40">
                        {filteredItemsInput.map(item => (
                          <button
                            key={item.id}
                            type="button"
                            className="w-full text-left px-4 py-2.5 text-xs text-[#141714] dark:text-[#e2e2e2] uppercase hover:bg-[#eaede7] dark:hover:bg-[#282a2b] transition-colors focus:outline-none flex justify-between items-center cursor-pointer"
                            onClick={() => handleSelectItem(item)}
                          >
                            <div className="flex flex-col">
                              <span className="font-['JetBrains_Mono'] font-extrabold text-[#4d6600] dark:text-[#caf300]">{item.code}</span>
                              <span className="text-[#4a5142] dark:text-gray-300 font-sans font-medium text-[11px] truncate max-w-[280px]">{item.name}</span>
                            </div>
                            <span className="bg-[#f8f9f7] dark:bg-[#0c0f0f] border border-[#d4d8cd] dark:border-[#444932] text-[9px] text-[#4a5142] dark:text-[#c5c9ac] px-2 py-0.5 rounded font-bold uppercase select-none shrink-0">
                              Saldo: {item.quantity} U
                            </span>
                          </button>
                        ))}
                      </div>
                    )}

                    {itemDropdownOpen && filteredItemsInput.length === 0 && (
                      <div className="absolute z-50 left-0 right-0 mt-1.5 bg-white dark:bg-[#121414] border border-red-300 dark:border-red-500/40 rounded-xl p-3 text-[10px] text-red-700 dark:text-red-200 font-bold uppercase text-center tracking-wider">
                        ⚠️ Item não cadastrado no estoque! Por favor, cadastre o SKU no Controle de Estoque primeiro.
                      </div>
                    )}
                  </div>

                  {/* Quantity */}
                  <div>
                    <label className="text-[10px] font-bold text-[#6b7361] dark:text-[#8f9378] tracking-widest uppercase block mb-1.5">
                      Quantidade Solicitada na Entrada <span className="text-red-500 dark:text-red-400">*</span>
                    </label>
                    <input
                      type="number"
                      required
                      min="1"
                      step="1"
                      className="auth-input rounded-xl font-['JetBrains_Mono'] text-xs font-bold"
                      placeholder="Ex: 10"
                      value={quantity}
                      onChange={(e) => {
                        const val = e.target.value;
                        setQuantity(val === '' ? '' : Math.max(1, Number(val)));
                      }}
                    />
                  </div>
                </div>

                {/* Action buttons */}
                <div className="pt-6 flex gap-4">
                  <button
                    type="button"
                    onClick={() => setShowForm(false)}
                    className="flex-1 py-3.5 border border-[#d4d8cd] dark:border-[#444932] text-[#4a5142] dark:text-[#c5c9ac] font-bold text-xs tracking-widest rounded-xl hover:bg-[#eaede7] dark:hover:bg-[#333535] transition-all cursor-pointer"
                  >
                    CANCELAR
                  </button>
                  <button
                    type="submit"
                    disabled={launching}
                    className="flex-1 py-3.5 bg-[#caf300] text-[#121414] font-bold text-xs tracking-widest rounded-xl hover:brightness-110 shadow-lg flex items-center justify-center gap-2 transition-all cursor-pointer"
                  >
                    {launching ? <Loader2 className="animate-spin" size={14} /> : 'CONFIRMAR ENTRADA'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
