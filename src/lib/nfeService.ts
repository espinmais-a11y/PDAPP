import { NFeEmission, NFeItem, FiscalEmitterConfig } from '../types';

export const DEFAULT_FISCAL_EMITTER: FiscalEmitterConfig = {
  corporate_name: 'PD EMPILHADEIRAS LTDA',
  trade_name: 'PD EMPILHADEIRAS - LOCAÇÃO E MANUTENÇÃO',
  cnpj: '12.345.678/0001-99',
  state_registration: '123.456.789.110',
  municipal_registration: '987.654-3',
  tax_regime: '1', // Simples Nacional
  street: 'Av. Industrial das Nações',
  number: '1450',
  complement: 'Galpão 04',
  neighborhood: 'Distrito Industrial',
  city: 'São Paulo',
  state: 'SP',
  cep: '04578-000',
  environment: 'homologation',
  next_nfe_number: 1042,
  series: 1,
  api_gateway_key: ''
};

export interface NatureOption {
  code: string;
  name: string;
  cfop_state: string;
  cfop_interstate: string;
  default_csosn: string;
  legal_note: string;
}

export const NATUREZAS_OPERACAO: NatureOption[] = [
  {
    code: 'VENDA_PECAS',
    name: 'Venda de Peças e Acessórios',
    cfop_state: '5.102',
    cfop_interstate: '6.102',
    default_csosn: '102',
    legal_note: 'Documento emitido por ME ou EPP optante pelo Simples Nacional. Não gera direito a crédito fiscal de IPI.'
  },
  {
    code: 'REMESSA_LOCACAO',
    name: 'Remessa de Empilhadeira para Locação',
    cfop_state: '5.949',
    cfop_interstate: '6.949',
    default_csosn: '400',
    legal_note: 'Remessa de bem para locação de bens móveis. Não incidência de ICMS conforme art. 3º, inciso IX da Lei Complementar 87/96 (Lei Kandir) e Súmula Vinculante 31 do STF.'
  },
  {
    code: 'RETORNO_LOCACAO',
    name: 'Retorno de Locação de Bem Móvel',
    cfop_state: '1.949',
    cfop_interstate: '2.949',
    default_csosn: '400',
    legal_note: 'Retorno de maquinário remetido anteriormente para locação. Não incidência de ICMS conforme art. 3º, inciso IX da LC 87/96.'
  },
  {
    code: 'REMESSA_CONSERTO',
    name: 'Remessa para Conserto ou Reparo',
    cfop_state: '5.915',
    cfop_interstate: '6.915',
    default_csosn: '400',
    legal_note: 'Remessa de equipamento ou componente para conserto ou reparo externo. Suspensão de ICMS.'
  },
  {
    code: 'RETORNO_CONSERTO',
    name: 'Retorno de Conserto ou Reparo',
    cfop_state: '5.916',
    cfop_interstate: '6.916',
    default_csosn: '400',
    legal_note: 'Retorno de equipamento recebido para conserto ou manutenção técnica.'
  },
  {
    code: 'OUTRA_SAIDA',
    name: 'Outra Saída de Mercadoria ou Bem',
    cfop_state: '5.949',
    cfop_interstate: '6.949',
    default_csosn: '400',
    legal_note: 'Operação de saída não especificada, sem incidência tributária.'
  }
];

// Cálculo do dígito verificador da Chave de Acesso (Módulo 11 SEFAZ)
export function calculateNFeDV(key43: string): number {
  const weights = [2, 3, 4, 5, 6, 7, 8, 9];
  let sum = 0;
  let weightIndex = 0;

  for (let i = key43.length - 1; i >= 0; i--) {
    sum += parseInt(key43[i], 10) * weights[weightIndex];
    weightIndex = (weightIndex + 1) % weights.length;
  }

  const remainder = sum % 11;
  if (remainder === 0 || remainder === 1) return 0;
  return 11 - remainder;
}

// Gera a Chave de Acesso de 44 dígitos da NF-e (Modelo 55)
export function generateNFeAccessKey(
  ufCode: string, // '35' para SP
  date: Date,
  cnpj: string,
  series: number,
  nfeNumber: number,
  numericCode?: string
): string {
  const cleanCnpj = cnpj.replace(/\D/g, '').padStart(14, '0');
  const year = date.getFullYear().toString().slice(-2);
  const month = (date.getMonth() + 1).toString().padStart(2, '0');
  const aamm = `${year}${month}`;
  const model = '55'; // NF-e de Produtos
  const seriesStr = series.toString().padStart(3, '0');
  const numberStr = nfeNumber.toString().padStart(9, '0');
  const tpEmis = '1'; // 1 = Normal
  const cNF = numericCode || Math.floor(10000000 + Math.random() * 90000000).toString();

  const key43 = `${ufCode}${aamm}${cleanCnpj}${model}${seriesStr}${numberStr}${tpEmis}${cNF}`;
  const dv = calculateNFeDV(key43);
  return `${key43}${dv}`;
}

export function formatAccessKey(key: string): string {
  if (!key) return '';
  const clean = key.replace(/\D/g, '');
  return clean.replace(/(\d{4})(?=\d)/g, '$1 ').trim();
}

// Gerador de XML Oficial da NF-e 4.00
export function generateNFeXML(nfe: NFeEmission, emitter: FiscalEmitterConfig): string {
  const cleanEmitterCnpj = emitter.cnpj.replace(/\D/g, '');
  const cleanEmitterIE = emitter.state_registration.replace(/\D/g, '');
  const cleanDestTaxId = nfe.customer_tax_id.replace(/\D/g, '');
  const isDestCnpj = cleanDestTaxId.length === 14;

  const issueDateIso = new Date(nfe.issued_at).toISOString();

  const itemsXml = nfe.items.map((item, index) => {
    const itemNum = index + 1;
    const cleanNcm = (item.ncm || '84312011').replace(/\D/g, '').padEnd(8, '0');
    const cleanCfop = item.cfop.replace(/\D/g, '');

    return `
      <det nItem="${itemNum}">
        <prod>
          <cProd>${escapeXml(item.code || `ITEM-${itemNum}`)}</cProd>
          <cEAN>SEM GTIN</cEAN>
          <xProd>${escapeXml(item.description)}</xProd>
          <NCM>${cleanNcm}</NCM>
          <CFOP>${cleanCfop}</CFOP>
          <uCom>${escapeXml(item.unit || 'UN')}</uCom>
          <qCom>${item.quantity.toFixed(4)}</qCom>
          <vUnCom>${item.unit_price.toFixed(4)}</vUnCom>
          <vProd>${item.total_price.toFixed(2)}</vProd>
          <cEANTrib>SEM GTIN</cEANTrib>
          <uTrib>${escapeXml(item.unit || 'UN')}</uTrib>
          <qTrib>${item.quantity.toFixed(4)}</qTrib>
          <vUnTrib>${item.unit_price.toFixed(4)}</vUnTrib>
          <indTot>1</indTot>
        </prod>
        <imposto>
          <ICMS>
            <ICMSSN102>
              <orig>0</orig>
              <CSOSN>${item.csosn || '102'}</CSOSN>
            </ICMSSN102>
          </ICMS>
          <PIS>
            <PISNT>
              <CST>07</CST>
            </PISNT>
          </PIS>
          <COFINS>
            <COFINSNT>
              <CST>07</CST>
            </COFINSNT>
          </COFINS>
        </imposto>
      </det>`;
  }).join('');

  return `<?xml version="1.0" encoding="UTF-8"?>
<nfeProc versao="4.00" xmlns="http://www.portalfiscal.inf.br/nfe">
  <NFe>
    <infNFe Id="NFe${nfe.access_key}" versao="4.00">
      <ide>
        <cUF>35</cUF>
        <cNF>${nfe.access_key.substring(35, 43)}</cNF>
        <natOp>${escapeXml(nfe.nature_operation)}</natOp>
        <mod>55</mod>
        <serie>${nfe.series}</serie>
        <nNF>${nfe.nfe_number}</nNF>
        <dhEmi>${issueDateIso}</dhEmi>
        <tpNF>1</tpNF>
        <idDest>1</idDest>
        <cMunFG>3550308</cMunFG>
        <tpImp>1</tpImp>
        <tpEmis>1</tpEmis>
        <cDV>${nfe.access_key.slice(-1)}</cDV>
        <tpAmb>${emitter.environment === 'production' ? '1' : '2'}</tpAmb>
        <finNFe>1</finNFe>
        <indFinal>1</indFinal>
        <indPres>1</indPres>
        <procEmi>0</procEmi>
        <verProc>PD_ERP_v2.0</verProc>
      </ide>
      <emit>
        <CNPJ>${cleanEmitterCnpj}</CNPJ>
        <xNome>${escapeXml(emitter.corporate_name)}</xNome>
        <xFant>${escapeXml(emitter.trade_name)}</xFant>
        <enderEmit>
          <xLgr>${escapeXml(emitter.street)}</xLgr>
          <nro>${escapeXml(emitter.number)}</nro>
          <xCpl>${escapeXml(emitter.complement || '')}</xCpl>
          <xBairro>${escapeXml(emitter.neighborhood)}</xBairro>
          <cMun>3550308</cMun>
          <xMun>${escapeXml(emitter.city)}</xMun>
          <UF>${emitter.state}</UF>
          <CEP>${emitter.cep.replace(/\D/g, '')}</CEP>
          <cPais>1058</cPais>
          <xPais>BRASIL</xPais>
        </enderEmit>
        <IE>${cleanEmitterIE}</IE>
        <CRT>${emitter.tax_regime}</CRT>
      </emit>
      <dest>
        ${isDestCnpj ? `<CNPJ>${cleanDestTaxId}</CNPJ>` : `<CPF>${cleanDestTaxId}</CPF>`}
        <xNome>${escapeXml(nfe.customer_name)}</xNome>
        <enderDest>
          <xLgr>${escapeXml(nfe.customer_address || 'Endereco Cadastrado')}</xLgr>
          <nro>S/N</nro>
          <xBairro>Centro</xBairro>
          <cMun>3550308</cMun>
          <xMun>${escapeXml(nfe.customer_city || 'Sao Paulo')}</xMun>
          <UF>${escapeXml(nfe.customer_state || 'SP')}</UF>
          <CEP>${(nfe.customer_cep || '01000000').replace(/\D/g, '')}</CEP>
          <cPais>1058</cPais>
          <xPais>BRASIL</xPais>
        </enderDest>
        <indIEDest>9</indIEDest>
      </dest>
      ${itemsXml}
      <total>
        <ICMSTot>
          <vBC>${nfe.icms_base.toFixed(2)}</vBC>
          <vICMS>${nfe.icms_value.toFixed(2)}</vICMS>
          <vICMSDeson>0.00</vICMSDeson>
          <vFCP>0.00</vFCP>
          <vBCST>0.00</vBCST>
          <vST>0.00</vST>
          <vFCPST>0.00</vFCPST>
          <vFCPSTRet>0.00</vFCPSTRet>
          <vProd>${nfe.total_products.toFixed(2)}</vProd>
          <vFrete>${nfe.freight_value.toFixed(2)}</vFrete>
          <vSeg>0.00</vSeg>
          <vDesc>${nfe.discount_value.toFixed(2)}</vDesc>
          <vII>0.00</vII>
          <vIPI>0.00</vIPI>
          <vIPIDevol>0.00</vIPIDevol>
          <vPIS>0.00</vPIS>
          <vCOFINS>0.00</vCOFINS>
          <vOutro>0.00</vOutro>
          <vNF>${nfe.total_nfe.toFixed(2)}</vNF>
        </ICMSTot>
      </total>
      <transp>
        <modFrete>${nfe.transport_modality}</modFrete>
        ${nfe.transport_carrier_name ? `
        <transporta>
          <xNome>${escapeXml(nfe.transport_carrier_name)}</xNome>
        </transporta>` : ''}
        ${nfe.transport_vehicle_plate ? `
        <veicTransp>
          <placa>${escapeXml(nfe.transport_vehicle_plate)}</placa>
          <UF>${escapeXml(nfe.transport_vehicle_uf || 'SP')}</UF>
        </veicTransp>` : ''}
        ${nfe.transport_volume_qty ? `
        <vol>
          <qVol>${nfe.transport_volume_qty}</qVol>
          <esp>${escapeXml(nfe.transport_volume_species || 'VOLUMES')}</esp>
          <pesoL>${(nfe.transport_weight_net || 0).toFixed(3)}</pesoL>
          <pesoB>${(nfe.transport_weight_gross || 0).toFixed(3)}</pesoB>
        </vol>` : ''}
      </transp>
      <pag>
        <detPag>
          <tPag>01</tPag>
          <vPag>${nfe.total_nfe.toFixed(2)}</vPag>
        </detPag>
      </pag>
      <infAdic>
        <infCpl>${escapeXml(nfe.additional_info)}</infCpl>
      </infAdic>
    </infNFe>
  </NFe>
  <protNFe versao="4.00">
    <infProt>
      <tpAmb>${emitter.environment === 'production' ? '1' : '2'}</tpAmb>
      <verAplic>SP_NFE_PL_009_V4</verAplic>
      <chNFe>${nfe.access_key}</chNFe>
      <dhRecbto>${issueDateIso}</dhRecbto>
      <nProt>${nfe.protocol}</nProt>
      <digVal>Smp9392/0XkAkwj299s=</digVal>
      <cStat>100</cStat>
      <xMotivo>Autorizado o uso da NF-e</xMotivo>
    </infProt>
  </protNFe>
</nfeProc>`;
}

function escapeXml(unsafe: string): string {
  if (!unsafe) return '';
  return unsafe
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

// Download de arquivo XML gerado
export function downloadXmlFile(filename: string, content: string) {
  const blob = new Blob([content], { type: 'application/xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
