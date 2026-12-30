const fs = require('fs'), path = require('path'), os = require('os'), readline = require('readline');
const { createClient } = require('@supabase/supabase-js');

const env = Object.fromEntries(fs.readFileSync('.env.local', 'utf8').split('\n').filter((l) => l.includes('=')).map((l) => {
  const i = l.indexOf('=');
  return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^["']|["']$/g, '')];
}));
const sb = createClient(env.EXPO_PUBLIC_SUPABASE_URL, env.EXPO_PUBLIC_SUPABASE_KEY);

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
let mudo = false;
rl._writeToOutput = (s) => { if (!mudo) process.stdout.write(s); };
const ask = (q, esconder) => new Promise((ok) => {
  process.stdout.write(q);
  mudo = !!esconder;
  rl.question('', (a) => { mudo = false; if (esconder) process.stdout.write('\n'); ok(a.trim()); });
});

const videos = [
  { arquivo: '1059-142621447_medium.mp4', nome: 'Gato-camelo em quatro apoios', sets: '3', reps: '10', duration: null, frequency: '1x ao dia',
    instructions: 'Em quatro apoios, alterne arredondar e estender a coluna devagar, acompanhando a respiração. Pare se sentir dor.' },
  { arquivo: '200657-913478674_medium.mp4', nome: 'Ondulação com corda naval', sets: '3', reps: null, duration: '20 segundos', frequency: '3x por semana',
    instructions: 'Faça somente com liberação do profissional. Joelhos levemente flexionados, abdômen firme e ombros relaxados.' },
  { arquivo: '293082_medium.mp4', nome: 'Alongamento borboleta', sets: '3', reps: null, duration: '30 segundos', frequency: '1x ao dia',
    instructions: 'Sentado, solas dos pés juntas, deixe os joelhos caírem para os lados sem forçar. Pare se houver dor.' },
  { arquivo: '293085_medium.mp4', nome: 'Marcha rápida no lugar', sets: '1', reps: null, duration: '3 minutos', frequency: '1x ao dia',
    instructions: 'Aquecimento em ritmo leve, em que você consiga conversar. Mantenha o tronco alinhado.' },
  { arquivo: '364105_medium.mp4', nome: 'Caminhada na esteira', sets: '1', reps: null, duration: '10 minutos', frequency: '3x por semana',
    instructions: 'Comece devagar e aumente o ritmo aos poucos. Use as barras de apoio se precisar.' },
];

(async () => {
  const login = await sb.auth.signInWithPassword({ email: await ask('E-mail do app: '), password: await ask('Senha (não aparece): ', true) });
  if (login.error) { console.log('Não consegui entrar: ' + login.error.message); process.exit(1); }
  const m = await sb.from('members').select('clinic_id').limit(1).single();
  if (m.error) { console.log('Conta sem clínica: ' + m.error.message); process.exit(1); }
  const clinica = m.data.clinic_id;

  let pasta = await ask('Pasta dos vídeos [Enter = Downloads]: ');
  pasta = pasta ? pasta.replace(/^~/, os.homedir()) : path.join(os.homedir(), 'Downloads');
  const achados = videos.filter((v) => fs.existsSync(path.join(pasta, v.arquivo)));
  videos.filter((v) => !achados.includes(v)).forEach((v) => console.log('Não encontrei: ' + v.arquivo));
  if (!achados.length) { console.log('Nenhum vídeo na pasta ' + pasta); process.exit(1); }

  let paciente = null;
  const busca = await ask('Nome do paciente (Enter = só biblioteca): ');
  if (busca) {
    const p = await sb.from('patients').select('id, full_name').eq('clinic_id', clinica).eq('archived', false).ilike('full_name', `%${busca}%`);
    if (p.error) console.log(p.error.message);
    else if (p.data.length === 1) paciente = p.data[0];
    else console.log(p.data.length ? 'Vários pacientes: ' + p.data.map((x) => x.full_name).join(', ') + '. Só a biblioteca será atualizada.' : 'Paciente não encontrado. Só a biblioteca será atualizada.');
  }

  for (const [i, v] of achados.entries()) {
    const caminho = `${clinica}/${Date.now()}-${i}.mp4`;
    const up = await sb.storage.from('videos').upload(caminho, fs.readFileSync(path.join(pasta, v.arquivo)), { contentType: 'video/mp4' });
    if (up.error) { console.log(`Falhou o envio de ${v.nome}: ${up.error.message}`); continue; }
    const url = 'arquivo:' + caminho;
    const lib = await sb.from('exercises').upsert({ clinic_id: clinica, name: v.nome, video_url: url, instructions: v.instructions });
    if (lib.error) { console.log(`Biblioteca (${v.nome}): ${lib.error.message}`); continue; }
    let extra = '';
    if (paciente) {
      const ja = await sb.from('prescriptions').select('id').eq('patient_id', paciente.id).eq('name', v.nome).eq('active', true);
      if (ja.data && ja.data.length) extra = ' (paciente já tinha, pulei)';
      else {
        const r = await sb.from('prescriptions').insert({ patient_id: paciente.id, name: v.nome, video_url: url, instructions: v.instructions,
          sets: v.sets, reps: v.reps, duration: v.duration, frequency: v.frequency });
        extra = r.error ? ' (erro no paciente: ' + r.error.message + ')' : ' + treino de ' + paciente.full_name;
      }
    }
    console.log('OK: ' + v.nome + extra);
  }
  rl.close();
  process.exit(0);
})();
