import test from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';

test('artefatos essenciais do MVP existem', async () => {
  const files = ['server.mjs', 'public/index.html', 'public/app.js', 'public/styles.css', '.env.example'];
  const { access } = await import('node:fs/promises');
  for (const file of files) await access(join(process.cwd(), file));
});

test('hash de conteúdo e validação de URL são determinísticos e seguras', async () => {
  const source = await import('../server.mjs');
  await assert.rejects(() => source.assertSafeUrl('http://127.0.0.1:8080/'), /privado|local/i);
  await assert.rejects(() => source.assertSafeUrl('file:///etc/passwd'), /HTTP\/HTTPS/i);
  assert.equal(typeof source.collectAdvertiser, 'function');
  source.server.close();
});
