import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { supabase } from './supabase';

const limpar = (t: string) =>
  t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>');

export async function gerarPdf(id: string) {
  const p = await supabase.from('patients').select('full_name, birth_date').eq('id', id).single();
  if (p.error) throw p.error;
  const r = await supabase.from('records').select('*').eq('patient_id', id).order('created_at');
  if (r.error) throw r.error;
  const nasc = p.data.birth_date?.split('-').reverse().join('/') || 'não informado';
  const itens = r.data.map((x) =>
    `<h3>${limpar(x.kind)}</h3><small>${new Date(x.created_at).toLocaleString('pt-BR')}</small><p>${limpar(x.content)}</p>`).join('');
  const { uri } = await Print.printToFileAsync({ html: `
    <html><head><meta charset="utf-8"><style>
      @page { margin: 48px; }
      body { font-family: sans-serif; color: #17201F; }
      h1 { color: #2F6B63; border-bottom: 2px solid #2F6B63; padding-bottom: 8px; }
      h3 { margin-bottom: 2px; color: #2F6B63; } small { color: #667371; }
    </style></head><body>
      <h1>Relatório de prontuário</h1>
      <p><b>Paciente:</b> ${limpar(p.data.full_name)}<br><b>Nascimento:</b> ${nasc}</p>
      ${itens || '<p>Sem registros.</p>'}
      <br><br><p>_______________________________<br>Assinatura e registro profissional</p>
    </body></html>` });
  await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' });
}
