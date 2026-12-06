export interface ParsedNFeXmlItem {
  lineNumber: number;
  code: string;
  ean: string;
  description: string;
  ncm: string;
  cfop: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
}

export interface ParsedNFeXmlData {
  invoiceNumber: string;
  series: string;
  issueDate: string; // YYYY-MM-DD
  accessKey: string;
  totalValue: number;
  supplier: {
    name: string;
    tradeName: string;
    taxId: string;
    rawTaxId: string;
    phone: string;
    email: string;
  };
  items: ParsedNFeXmlItem[];
}

function getTagText(parent: Element | Document | null, tagName: string): string {
  if (!parent) return '';
  // Try namespace-agnostic lookup first
  const byNs = parent.getElementsByTagNameNS('*', tagName);
  if (byNs && byNs.length > 0 && byNs[0].textContent) {
    return byNs[0].textContent.trim();
  }
  const byTag = parent.getElementsByTagName(tagName);
  if (byTag && byTag.length > 0 && byTag[0].textContent) {
    return byTag[0].textContent.trim();
  }
  return '';
}

function getFirstElement(parent: Element | Document | null, tagName: string): Element | null {
  if (!parent) return null;
  const byNs = parent.getElementsByTagNameNS('*', tagName);
  if (byNs && byNs.length > 0) return byNs[0];
  const byTag = parent.getElementsByTagName(tagName);
  if (byTag && byTag.length > 0) return byTag[0];
  return null;
}

function getAllElements(parent: Element | Document | null, tagName: string): Element[] {
  if (!parent) return [];
  const byNs = parent.getElementsByTagNameNS('*', tagName);
  if (byNs && byNs.length > 0) return Array.from(byNs);
  const byTag = parent.getElementsByTagName(tagName);
  return Array.from(byTag);
}

export function formatTaxId(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 14) {
    return digits.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5');
  }
  if (digits.length === 11) {
    return digits.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4');
  }
  return raw;
}

export function formatPhoneFromXml(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 11) {
    return digits.replace(/^(\d{2})(\d{5})(\d{4})$/, '($1) $2-$3');
  }
  if (digits.length === 10) {
    return digits.replace(/^(\d{2})(\d{4})(\d{4})$/, '($1) $2-$3');
  }
  return raw;
}

export function parseNFeXml(xmlString: string): ParsedNFeXmlData {
  if (!xmlString || !xmlString.trim()) {
    throw new Error('O arquivo XML está vazio.');
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlString, 'application/xml');

  const parserError = doc.getElementsByTagName('parsererror');
  if (parserError && parserError.length > 0) {
    throw new Error('Arquivo XML inválido ou corrompido. Verifique se selecionou o XML oficial da NF-e.');
  }

  const infNFe = getFirstElement(doc, 'infNFe');
  if (!infNFe) {
    throw new Error('Estrutura de NF-e (<infNFe>) não encontrada neste arquivo XML.');
  }

  const ide = getFirstElement(infNFe, 'ide');
  const emit = getFirstElement(infNFe, 'emit');
  const totalEl = getFirstElement(infNFe, 'ICMSTot') || getFirstElement(infNFe, 'total');
  const protNFe = getFirstElement(doc, 'protNFe');

  const nNF = getTagText(ide, 'nNF');
  const serie = getTagText(ide, 'serie') || '1';
  const dhEmi = getTagText(ide, 'dhEmi') || getTagText(ide, 'dEmi');

  let issueDate = new Date().toISOString().split('T')[0];
  if (dhEmi) {
    const dateMatch = dhEmi.match(/^(\d{4}-\d{2}-\d{2})/);
    if (dateMatch) {
      issueDate = dateMatch[1];
    }
  }

  // Access key from protNFe or infNFe Id attribute
  let accessKey = getTagText(protNFe, 'chNFe');
  if (!accessKey) {
    const idAttr = infNFe.getAttribute('Id') || '';
    accessKey = idAttr.replace(/^NFe/i, '').replace(/\D/g, '');
  }

  // Supplier / Emitter
  const rawCnpj = getTagText(emit, 'CNPJ') || getTagText(emit, 'CPF');
  const rawTaxDigits = rawCnpj.replace(/\D/g, '');
  const xNome = getTagText(emit, 'xNome');
  const xFant = getTagText(emit, 'xFant');
  const enderEmit = getFirstElement(emit, 'enderEmit');
  const rawPhone = getTagText(enderEmit, 'fone') || getTagText(emit, 'fone');
  const email = getTagText(emit, 'email');

  if (!xNome && !xFant) {
    throw new Error('Dados do fornecedor (<emit>) não encontrados no XML da NF-e.');
  }

  // Products / Items
  const detElements = getAllElements(infNFe, 'det');
  if (detElements.length === 0) {
    throw new Error('Nenhum item/produto (<det>) encontrado no XML da NF-e.');
  }

  const items: ParsedNFeXmlItem[] = detElements.map((det, idx) => {
    const prod = getFirstElement(det, 'prod');
    const nItemAttr = det.getAttribute('nItem');
    const lineNumber = nItemAttr ? parseInt(nItemAttr, 10) : idx + 1;

    const code = getTagText(prod, 'cProd') || `ITEM-${idx + 1}`;
    const ean = getTagText(prod, 'cEAN');
    const description = getTagText(prod, 'xProd') || 'ITEM SEM DESCRIÇÃO';
    const ncm = getTagText(prod, 'NCM');
    const cfop = getTagText(prod, 'CFOP');
    const unit = getTagText(prod, 'uCom') || 'UN';
    const qCom = parseFloat(getTagText(prod, 'qCom').replace(',', '.')) || 0;
    const vUnCom = parseFloat(getTagText(prod, 'vUnCom').replace(',', '.')) || 0;
    const vProd = parseFloat(getTagText(prod, 'vProd').replace(',', '.')) || (qCom * vUnCom);

    return {
      lineNumber,
      code: code.toUpperCase(),
      ean: ean && ean !== 'SEM GTIN' ? ean : '',
      description: description.toUpperCase(),
      ncm,
      cfop,
      unit: unit.toUpperCase(),
      quantity: qCom,
      unitPrice: vUnCom,
      totalPrice: vProd
    };
  });

  const vNF = parseFloat(getTagText(totalEl, 'vNF').replace(',', '.'));
  const totalValue = Number.isFinite(vNF)
    ? vNF
    : items.reduce((sum, it) => sum + it.totalPrice, 0);

  return {
    invoiceNumber: nNF ? `NF-${nNF}` : '',
    series: serie,
    issueDate,
    accessKey,
    totalValue,
    supplier: {
      name: (xNome || xFant).toUpperCase(),
      tradeName: (xFant || xNome).toUpperCase(),
      taxId: formatTaxId(rawTaxDigits),
      rawTaxId: rawTaxDigits,
      phone: formatPhoneFromXml(rawPhone),
      email: email.toLowerCase()
    },
    items
  };
}
