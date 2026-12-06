import React from 'react';
import { NFeEmission, FiscalEmitterConfig } from '../types';
import { formatAccessKey, downloadXmlFile } from '../lib/nfeService';
import { Printer, Download, Copy, X, Check, FileCode, ShieldCheck, AlertCircle } from 'lucide-react';
import { format } from 'date-fns';

interface DanfeViewerModalProps {
  nfe: NFeEmission;
  emitter: FiscalEmitterConfig;
  isOpen: boolean;
  onClose: () => void;
}

export function DanfeViewerModal({ nfe, emitter, isOpen, onClose }: DanfeViewerModalProps) {
  const [copiedKey, setCopiedKey] = React.useState(false);

  if (!isOpen) return null;

  const handleCopyKey = () => {
    navigator.clipboard.writeText(nfe.access_key);
    setCopiedKey(true);
    setTimeout(() => setCopiedKey(false), 2500);
  };

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadXml = () => {
    if (nfe.xml_content) {
      downloadXmlFile(`NFe_${nfe.access_key}.xml`, nfe.xml_content);
    }
  };

  const issueDateFormatted = nfe.issued_at 
    ? format(new Date(nfe.issued_at), 'dd/MM/yyyy') 
    : format(new Date(), 'dd/MM/yyyy');

  const issueTimeFormatted = nfe.issued_at 
    ? format(new Date(nfe.issued_at), 'HH:mm:ss') 
    : format(new Date(), 'HH:mm:ss');

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 dark:bg-black/80 backdrop-blur-sm flex justify-center p-2 sm:p-4">
      {/* Container do modal */}
      <div className="bg-white dark:bg-[#1a1c1d] border border-[#d4d8cd] dark:border-[#373b3e] text-[#141714] dark:text-[#e2e2e2] rounded-2xl w-full max-w-5xl shadow-2xl overflow-hidden flex flex-col my-auto max-h-[96vh]">
        {/* Barra superior de ações */}
        <div className="flex flex-wrap items-center justify-between p-4 bg-[#eaede7] dark:bg-[#121414] border-b border-[#d4d8cd] dark:border-[#373b3e] gap-3 print:hidden">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#caf300]/20 dark:bg-[#caf300]/10 flex items-center justify-center border border-[#a8ca00] dark:border-[#caf300]/20 text-[#4d6600] dark:text-[#caf300]">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-[#141714] dark:text-white text-base">DANFE - Documento Auxiliar da NF-e</h3>
                <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full font-['JetBrains_Mono'] ${
                  nfe.status === 'AUTORIZADA' 
                    ? 'bg-emerald-50 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-500/30' 
                    : nfe.status === 'CANCELADA'
                    ? 'bg-red-50 dark:bg-red-500/20 text-red-700 dark:text-red-400 border border-red-300 dark:border-red-500/30'
                    : 'bg-amber-50 dark:bg-amber-500/20 text-amber-700 dark:text-amber-400 border border-amber-300 dark:border-amber-500/30'
                }`}>
                  {nfe.status}
                </span>
              </div>
              <p className="text-xs text-[#4a5142] dark:text-[#a2a792] font-['JetBrains_Mono']">
                NF-e Nº {nfe.nfe_number} • Série {nfe.series} • Modelo 55 (Produtos)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleCopyKey}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-[#282b2c] hover:bg-[#e2e5de] dark:hover:bg-[#34383a] text-xs font-bold font-['JetBrains_Mono'] text-[#4a5142] dark:text-[#c5c9ac] border border-[#d4d8cd] dark:border-[#444932] transition-colors"
              title="Copiar Chave de Acesso de 44 dígitos"
            >
              {copiedKey ? <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedKey ? 'Copiada!' : 'Copiar Chave'}</span>
            </button>

            <button
              onClick={handleDownloadXml}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-[#282b2c] hover:bg-[#e2e5de] dark:hover:bg-[#34383a] text-xs font-bold font-['JetBrains_Mono'] text-[#4d6600] dark:text-[#caf300] border border-[#a8ca00] dark:border-[#caf300]/30 transition-colors"
              title="Baixar Arquivo XML Oficial da SEFAZ"
            >
              <FileCode className="w-3.5 h-3.5" />
              <span>Baixar XML</span>
            </button>

            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#caf300] hover:bg-[#b5db00] text-black font-extrabold text-xs font-['JetBrains_Mono'] transition-all shadow-sm active:scale-95"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Imprimir / PDF</span>
            </button>

            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-[#4a5142] dark:text-[#8f9378] hover:text-[#141714] dark:hover:text-white hover:bg-[#d4d8cd] dark:hover:bg-[#282b2c] transition-colors ml-1"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Área do Documento DANFE com estilo oficial em fundo branco e tipografia precisa para impressão */}
        <div className="overflow-y-auto p-4 sm:p-6 bg-[#e2e5de] dark:bg-[#0f1111]">
          <div 
            id="danfe-print-area" 
            className="bg-white text-black p-5 sm:p-7 max-w-[210mm] mx-auto text-[10px] leading-tight shadow-xl rounded-sm font-sans border border-neutral-300 print:border-none print:shadow-none print:p-0 print:m-0 print:max-w-none"
          >
            {/* CANHOTO DE ENTREGA */}
            <div className="border border-black mb-2">
              <div className="flex border-b border-black">
                <div className="p-1 flex-1 text-[8px] leading-none">
                  RECEBEMOS DE <span className="font-bold">{emitter.corporate_name}</span> OS PRODUTOS/SERVIÇOS CONSTANTES DA NOTA FISCAL INDICADA AO LADO
                </div>
                <div className="w-36 border-l border-black p-1 text-center font-bold">
                  NF-e<br />
                  <span className="text-xs">Nº {nfe.nfe_number}</span><br />
                  <span className="text-[8px]">SÉRIE {nfe.series}</span>
                </div>
              </div>
              <div className="flex text-[8px]">
                <div className="w-28 p-1 border-r border-black">
                  DATA DE RECEBIMENTO:
                  <div className="h-4"></div>
                </div>
                <div className="flex-1 p-1">
                  IDENTIFICAÇÃO E ASSINATURA DO RECEBEDOR:
                  <div className="h-4"></div>
                </div>
              </div>
            </div>

            {/* QUADRO PRINCIPAL: EMITENTE + DANFE + CHAVE */}
            <div className="border border-black flex mb-2">
              {/* Dados do Emitente */}
              <div className="w-[45%] p-2 border-r border-black flex flex-col justify-between">
                <div>
                  <div className="text-[12px] font-black uppercase tracking-tight">{emitter.corporate_name}</div>
                  <div className="text-[10px] font-bold text-neutral-800 uppercase">{emitter.trade_name}</div>
                  <div className="text-[8.5px] mt-1 text-neutral-700">
                    {emitter.street}, Nº {emitter.number} {emitter.complement ? `- ${emitter.complement}` : ''}<br />
                    {emitter.neighborhood} - CEP: {emitter.cep}<br />
                    {emitter.city} - {emitter.state}
                  </div>
                </div>
                <div className="text-[9px] font-bold mt-2">
                  FONE: (11) 4002-8922
                </div>
              </div>

              {/* Bloco DANFE */}
              <div className="w-[20%] p-2 border-r border-black text-center flex flex-col justify-between">
                <div>
                  <div className="font-black text-sm tracking-wider">DANFE</div>
                  <div className="text-[7.5px] leading-none mt-0.5">
                    DOCUMENTO AUXILIAR DA NOTA FISCAL ELETRÔNICA
                  </div>
                  <div className="flex justify-center gap-2 my-1 text-[8.5px]">
                    <div>0 - ENTRADA<br /><span className="font-bold border border-black px-1.5 py-0.5 mt-0.5 inline-block">1</span></div>
                    <div>1 - SAÍDA</div>
                  </div>
                  <div className="font-bold text-[10px]">
                    Nº {nfe.nfe_number}<br />
                    SÉRIE {nfe.series}
                  </div>
                </div>
                <div className="text-[7.5px] font-bold text-neutral-600">FOLHA 1/1</div>
              </div>

              {/* Chave de Acesso e Código de Barras */}
              <div className="w-[35%] p-2 flex flex-col justify-between">
                <div>
                  {/* Simulação gráfica do código de barras oficial Code128 */}
                  <div className="w-full h-8 bg-neutral-900 mb-1 flex items-center justify-center text-white text-[8px] font-mono tracking-widest overflow-hidden">
                    <div className="w-full h-full flex items-center justify-around px-1 opacity-90">
                      {Array.from({ length: 48 }).map((_, i) => (
                        <span 
                          key={i} 
                          className={`h-full bg-white ${i % 3 === 0 ? 'w-[2px]' : i % 5 === 0 ? 'w-[3px]' : 'w-[1px]'}`}
                        />
                      ))}
                    </div>
                  </div>
                  <div className="text-[7.5px] font-bold uppercase text-neutral-700">CHAVE DE ACESSO:</div>
                  <div className="text-[8.5px] font-mono font-bold tracking-tight text-center bg-neutral-100 p-0.5 border border-neutral-300">
                    {formatAccessKey(nfe.access_key)}
                  </div>
                </div>
                <div className="text-[7.5px] text-neutral-600 text-center mt-1">
                  Consulta de autenticidade no portal nacional da NF-e <br />
                  <span className="font-bold text-neutral-800">www.nfe.fazenda.gov.br/portal</span> ou no site da SEFAZ autorizadora.
                </div>
              </div>
            </div>

            {/* NATUREZA DA OPERAÇÃO / PROTOCOLO */}
            <div className="border border-black flex mb-2 text-[8.5px]">
              <div className="flex-1 p-1 border-r border-black">
                <span className="text-[7px] text-neutral-600 uppercase block font-bold">NATUREZA DA OPERAÇÃO</span>
                <span className="font-black text-[9.5px]">{nfe.nature_operation}</span>
              </div>
              <div className="w-72 p-1">
                <span className="text-[7px] text-neutral-600 uppercase block font-bold">PROTOCOLO DE AUTORIZAÇÃO DE USO</span>
                <span className="font-bold font-mono text-[9px]">
                  {nfe.protocol} - {issueDateFormatted} {issueTimeFormatted}
                </span>
              </div>
            </div>

            {/* INSCRIÇÕES */}
            <div className="border border-black flex mb-2 text-[8.5px]">
              <div className="flex-1 p-1 border-r border-black">
                <span className="text-[7px] text-neutral-600 uppercase block font-bold">INSCRIÇÃO ESTADUAL</span>
                <span className="font-bold font-mono">{emitter.state_registration}</span>
              </div>
              <div className="flex-1 p-1 border-r border-black">
                <span className="text-[7px] text-neutral-600 uppercase block font-bold">INSC. ESTADUAL DO SUBST. TRIB.</span>
                <span>-</span>
              </div>
              <div className="flex-1 p-1">
                <span className="text-[7px] text-neutral-600 uppercase block font-bold">CNPJ</span>
                <span className="font-bold font-mono">{emitter.cnpj}</span>
              </div>
            </div>

            {/* DESTINATÁRIO / REMETENTE */}
            <div className="text-[8px] font-bold uppercase bg-neutral-200 px-1 py-0.5 border border-black border-b-0">
              DESTINATÁRIO / REMETENTE
            </div>
            <div className="border border-black mb-2 text-[8.5px]">
              <div className="flex border-b border-black">
                <div className="flex-[3] p-1 border-r border-black">
                  <span className="text-[7px] text-neutral-600 uppercase block font-bold">NOME / RAZÃO SOCIAL</span>
                  <span className="font-bold">{nfe.customer_name}</span>
                </div>
                <div className="flex-[2] p-1 border-r border-black">
                  <span className="text-[7px] text-neutral-600 uppercase block font-bold">CNPJ / CPF</span>
                  <span className="font-bold font-mono">{nfe.customer_tax_id}</span>
                </div>
                <div className="w-28 p-1">
                  <span className="text-[7px] text-neutral-600 uppercase block font-bold">DATA DA EMISSÃO</span>
                  <span className="font-bold">{issueDateFormatted}</span>
                </div>
              </div>
              <div className="flex border-b border-black">
                <div className="flex-[3] p-1 border-r border-black">
                  <span className="text-[7px] text-neutral-600 uppercase block font-bold">ENDEREÇO</span>
                  <span>{nfe.customer_address || 'Endereço Cadastrado S/N'}</span>
                </div>
                <div className="flex-[2] p-1 border-r border-black">
                  <span className="text-[7px] text-neutral-600 uppercase block font-bold">BAIRRO / DISTRITO</span>
                  <span>Centro</span>
                </div>
                <div className="w-28 p-1">
                  <span className="text-[7px] text-neutral-600 uppercase block font-bold">CEP</span>
                  <span className="font-mono">{nfe.customer_cep || '01000-000'}</span>
                </div>
              </div>
              <div className="flex">
                <div className="flex-[3] p-1 border-r border-black">
                  <span className="text-[7px] text-neutral-600 uppercase block font-bold">MUNICÍPIO</span>
                  <span>{nfe.customer_city || 'São Paulo'}</span>
                </div>
                <div className="w-12 p-1 border-r border-black">
                  <span className="text-[7px] text-neutral-600 uppercase block font-bold">UF</span>
                  <span className="font-bold">{nfe.customer_state || 'SP'}</span>
                </div>
                <div className="flex-[2] p-1 border-r border-black">
                  <span className="text-[7px] text-neutral-600 uppercase block font-bold">FONE / FAX</span>
                  <span>(11) 98765-4321</span>
                </div>
                <div className="w-28 p-1">
                  <span className="text-[7px] text-neutral-600 uppercase block font-bold">INSCRIÇÃO ESTADUAL</span>
                  <span>{nfe.customer_ie || 'ISENTO'}</span>
                </div>
              </div>
            </div>

            {/* CÁLCULO DO IMPOSTO */}
            <div className="text-[8px] font-bold uppercase bg-neutral-200 px-1 py-0.5 border border-black border-b-0">
              CÁLCULO DO IMPOSTO
            </div>
            <div className="border border-black mb-2 text-[8.5px]">
              <div className="flex border-b border-black text-right">
                <div className="flex-1 p-1 border-r border-black">
                  <span className="text-[7px] text-neutral-600 uppercase block font-bold text-left">BASE DE CÁLC. DO ICMS</span>
                  <span className="font-mono font-bold">R$ {nfe.icms_base.toFixed(2)}</span>
                </div>
                <div className="flex-1 p-1 border-r border-black">
                  <span className="text-[7px] text-neutral-600 uppercase block font-bold text-left">VALOR DO ICMS</span>
                  <span className="font-mono font-bold">R$ {nfe.icms_value.toFixed(2)}</span>
                </div>
                <div className="flex-1 p-1 border-r border-black">
                  <span className="text-[7px] text-neutral-600 uppercase block font-bold text-left">BASE CÁLC. ICMS ST</span>
                  <span className="font-mono font-bold">R$ 0,00</span>
                </div>
                <div className="flex-1 p-1 border-r border-black">
                  <span className="text-[7px] text-neutral-600 uppercase block font-bold text-left">VALOR DO ICMS ST</span>
                  <span className="font-mono font-bold">R$ 0,00</span>
                </div>
                <div className="flex-1 p-1">
                  <span className="text-[7px] text-neutral-600 uppercase block font-bold text-left">VALOR TOTAL PRODUTOS</span>
                  <span className="font-mono font-black text-[9.5px]">R$ {nfe.total_products.toFixed(2)}</span>
                </div>
              </div>
              <div className="flex text-right">
                <div className="flex-1 p-1 border-r border-black">
                  <span className="text-[7px] text-neutral-600 uppercase block font-bold text-left">VALOR DO FRETE</span>
                  <span className="font-mono font-bold">R$ {nfe.freight_value.toFixed(2)}</span>
                </div>
                <div className="flex-1 p-1 border-r border-black">
                  <span className="text-[7px] text-neutral-600 uppercase block font-bold text-left">VALOR DO SEGURO</span>
                  <span className="font-mono font-bold">R$ 0,00</span>
                </div>
                <div className="flex-1 p-1 border-r border-black">
                  <span className="text-[7px] text-neutral-600 uppercase block font-bold text-left">DESCONTO</span>
                  <span className="font-mono font-bold">R$ {nfe.discount_value.toFixed(2)}</span>
                </div>
                <div className="flex-1 p-1 border-r border-black">
                  <span className="text-[7px] text-neutral-600 uppercase block font-bold text-left">OUTRAS DESPESAS</span>
                  <span className="font-mono font-bold">R$ 0,00</span>
                </div>
                <div className="flex-1 p-1 bg-neutral-100">
                  <span className="text-[7px] text-neutral-700 uppercase block font-black text-left">VALOR TOTAL DA NOTA</span>
                  <span className="font-mono font-black text-[11px] text-black">R$ {nfe.total_nfe.toFixed(2)}</span>
                </div>
              </div>
            </div>

            {/* TRANSPORTADOR / VOLUMES TRANSPORTADOS */}
            <div className="text-[8px] font-bold uppercase bg-neutral-200 px-1 py-0.5 border border-black border-b-0">
              TRANSPORTADOR / VOLUMES TRANSPORTADOS
            </div>
            <div className="border border-black mb-2 text-[8.5px]">
              <div className="flex border-b border-black">
                <div className="flex-[3] p-1 border-r border-black">
                  <span className="text-[7px] text-neutral-600 uppercase block font-bold">RAZÃO SOCIAL</span>
                  <span>{nfe.transport_carrier_name || 'O MESMO / TRANSPORTE PRÓPRIO'}</span>
                </div>
                <div className="flex-[1.5] p-1 border-r border-black">
                  <span className="text-[7px] text-neutral-600 uppercase block font-bold">FRETE POR CONTA</span>
                  <span className="font-bold">
                    {nfe.transport_modality === '0' ? '0 - Remetente (CIF)' : nfe.transport_modality === '1' ? '1 - Destinatário (FOB)' : '9 - Sem Frete'}
                  </span>
                </div>
                <div className="w-24 p-1 border-r border-black">
                  <span className="text-[7px] text-neutral-600 uppercase block font-bold">PLACA DO VEÍCULO</span>
                  <span className="font-mono font-bold">{nfe.transport_vehicle_plate || 'PD-4420'}</span>
                </div>
                <div className="w-12 p-1 border-r border-black">
                  <span className="text-[7px] text-neutral-600 uppercase block font-bold">UF</span>
                  <span>{nfe.transport_vehicle_uf || 'SP'}</span>
                </div>
                <div className="flex-[1.5] p-1">
                  <span className="text-[7px] text-neutral-600 uppercase block font-bold">CNPJ / CPF</span>
                  <span className="font-mono">{emitter.cnpj}</span>
                </div>
              </div>
              <div className="flex">
                <div className="w-20 p-1 border-r border-black">
                  <span className="text-[7px] text-neutral-600 uppercase block font-bold">QUANTIDADE</span>
                  <span className="font-mono font-bold">{nfe.transport_volume_qty || 1}</span>
                </div>
                <div className="flex-1 p-1 border-r border-black">
                  <span className="text-[7px] text-neutral-600 uppercase block font-bold">ESPÉCIE</span>
                  <span>{nfe.transport_volume_species || 'VOLUMES'}</span>
                </div>
                <div className="flex-1 p-1 border-r border-black">
                  <span className="text-[7px] text-neutral-600 uppercase block font-bold">PESO BRUTO</span>
                  <span className="font-mono">{(nfe.transport_weight_gross || 0).toFixed(3)} kg</span>
                </div>
                <div className="flex-1 p-1">
                  <span className="text-[7px] text-neutral-600 uppercase block font-bold">PESO LÍQUIDO</span>
                  <span className="font-mono">{(nfe.transport_weight_net || 0).toFixed(3)} kg</span>
                </div>
              </div>
            </div>

            {/* DADOS DOS PRODUTOS / SERVIÇOS */}
            <div className="text-[8px] font-bold uppercase bg-neutral-200 px-1 py-0.5 border border-black border-b-0">
              DADOS DO PRODUTO / SERVIÇOS
            </div>
            <div className="border border-black mb-2 overflow-x-auto">
              <table className="w-full text-[8px] border-collapse">
                <thead>
                  <tr className="bg-neutral-100 border-b border-black text-neutral-700">
                    <th className="p-1 text-left border-r border-black w-14">CÓDIGO</th>
                    <th className="p-1 text-left border-r border-black">DESCRIÇÃO DOS PRODUTOS / SERVIÇOS</th>
                    <th className="p-1 text-center border-r border-black w-16">NCM/SH</th>
                    <th className="p-1 text-center border-r border-black w-12">CSOSN</th>
                    <th className="p-1 text-center border-r border-black w-12">CFOP</th>
                    <th className="p-1 text-center border-r border-black w-10">UN</th>
                    <th className="p-1 text-right border-r border-black w-12">QTD.</th>
                    <th className="p-1 text-right border-r border-black w-16">VLR. UNIT.</th>
                    <th className="p-1 text-right border-r border-black w-16">VLR. TOTAL</th>
                    <th className="p-1 text-right border-r border-black w-14">BC ICMS</th>
                    <th className="p-1 text-right w-12">VLR. ICMS</th>
                  </tr>
                </thead>
                <tbody>
                  {nfe.items.map((item, idx) => (
                    <tr key={idx} className="border-b border-neutral-300 last:border-none">
                      <td className="p-1 font-mono border-r border-black">{item.code || `P-${idx+1}`}</td>
                      <td className="p-1 font-bold border-r border-black uppercase">{item.description}</td>
                      <td className="p-1 font-mono text-center border-r border-black">{item.ncm}</td>
                      <td className="p-1 font-mono text-center border-r border-black">{item.csosn || '102'}</td>
                      <td className="p-1 font-mono text-center border-r border-black font-bold">{item.cfop}</td>
                      <td className="p-1 text-center border-r border-black">{item.unit || 'UN'}</td>
                      <td className="p-1 font-mono text-right border-r border-black">{item.quantity}</td>
                      <td className="p-1 font-mono text-right border-r border-black">R$ {item.unit_price.toFixed(2)}</td>
                      <td className="p-1 font-mono text-right border-r border-black font-bold">R$ {item.total_price.toFixed(2)}</td>
                      <td className="p-1 font-mono text-right border-r border-black">0,00</td>
                      <td className="p-1 font-mono text-right">0,00</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* DADOS ADICIONAIS / INFORMAÇÕES COMPLEMENTARES */}
            <div className="text-[8px] font-bold uppercase bg-neutral-200 px-1 py-0.5 border border-black border-b-0">
              DADOS ADICIONAIS
            </div>
            <div className="border border-black flex text-[8px] min-h-[50px]">
              <div className="flex-[3] p-1.5 border-r border-black leading-normal">
                <span className="text-[7px] text-neutral-600 uppercase block font-bold mb-0.5">INFORMAÇÕES COMPLEMENTARES</span>
                <div className="whitespace-pre-line text-neutral-800 font-sans">
                  {nfe.additional_info || 'Sem informações adicionais.'}
                </div>
              </div>
              <div className="flex-1 p-1.5">
                <span className="text-[7px] text-neutral-600 uppercase block font-bold mb-0.5">RESERVADO AO FISCO</span>
                <div className="text-[7.5px] text-neutral-500 font-mono">
                  MD-5: 4a9f91a4e12c129e92d0012fba001a1c
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
