import { access, readFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';

const required = [
  'AGENTS.md',
  'docs/PRODUCT_SPEC.md',
  'docs/ROADMAP.md',
  'docs/AUTONOMY_PROTOCOL.md',
  'docs/DECISIONS.md',
  'docs/PROGRESS.md',
  'server.mjs',
  'package.json'
];

const failures = [];
for (const file of required) {
  try { await access(file); } catch { failures.push(`Arquivo obrigatório ausente: ${file}`); }
}

if (!failures.length) {
  const roadmap = await readFile('docs/ROADMAP.md', 'utf8');
  const progress = await readFile('docs/PROGRESS.md', 'utf8');
  const inProgress = [...roadmap.matchAll(/- Estado: In progress/g)].length;
  if (inProgress > 1) failures.push(`Roadmap possui ${inProgress} itens In progress; o máximo é 1.`);
  if (!/Próximo item obrigatório:/i.test(progress)) failures.push('PROGRESS.md não informa o próximo item obrigatório.');
  if (!/R-\d{3}/.test(roadmap)) failures.push('ROADMAP.md não contém IDs de tarefas válidos.');
}

const git = spawnSync('git', ['status', '--short'], { encoding: 'utf8' });
if (git.error) failures.push(`Não foi possível consultar o Git: ${git.error.message}`);

if (failures.length) {
  console.error('Agent health: FALHOU');
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log('Agent health: OK');
console.log('Estágio esperado: demonstração; próximo item: R-001.');
if (git.stdout.trim()) console.log('Aviso: existem alterações locais que devem ser preservadas e revisadas.');

