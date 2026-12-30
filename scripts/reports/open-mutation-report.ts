import { execFileSync, spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { release } from 'node:os';
import { resolve } from 'node:path';

const REPORT = resolve('reports/mutation/index.html');

function openerFor(file: string): [string, string[]] {
  if (process.platform === 'darwin') {
    return ['open', [file]];
  }

  if (process.platform === 'win32') {
    return ['cmd', ['/c', 'start', '', file]];
  }

  if (release().toLowerCase().includes('microsoft')) {
    const windowsPath = execFileSync('wslpath', ['-w', file], {
      encoding: 'utf8',
    }).trim();

    return ['explorer.exe', [windowsPath]];
  }

  return ['xdg-open', [file]];
}

if (existsSync(REPORT)) {
  const [program, args] = openerFor(REPORT);
  spawn(program, args, { detached: true, stdio: 'ignore' }).unref();
} else {
  process.stderr.write(
    'Relatório não encontrado. Rode antes: pnpm test:mutation\n',
  );
  process.exitCode = 1;
}
