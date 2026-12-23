// Gets this repo ready on a new PC: npm run setup
// Checks Node, installs the exact packages, builds the app, and says what is missing beside the repo.
import { execSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const repo = join(import.meta.dirname, '..');
const beside = dirname(repo);
const least = Number(readFileSync(join(repo, '.nvmrc'), 'utf8'));
const run = (command) => {
  console.log(`\n> ${command}`);
  execSync(command, { cwd: repo, stdio: 'inherit' });
};

// Newer is fine. The packages say no themselves if one of them ever is not.
if (Number(process.versions.node.split('.')[0]) < least) {
  console.error(
    `teamdex needs Node ${least} or newer; this terminal has ${process.versions.node}. Get it from nodejs.org.`,
  );
  process.exit(1);
}

try {
  run('npm ci');
  run('npm run build');
} catch {
  console.error('\nSetup stopped. The message above says why; fix it and run npm run setup again.');
  process.exit(1);
}

console.log('\nReady.');
console.log('  npm run dev    write code, with live reload    http://localhost:5179');
console.log('  npm start      use the real app                http://localhost:5178');
console.log('  npm run check  types, lint, format and tests');
if (!existsSync(join(beside, 'Brown-Dust-2-Asset', 'ui', 'illust', 'illust_inven_char'))) {
  console.log(`\nNo portraits yet, so initials show. In ${beside}, run:`);
  console.log(
    '  git clone --depth 1 --filter=blob:none --sparse https://github.com/myssal/Brown-Dust-2-Asset.git\n' +
      '  git -C Brown-Dust-2-Asset sparse-checkout set ' +
      'ui/illust/illust_inven_char ui/icon/icon_costume ui/icon/icon_equipment ui/icon/element ' +
      'ui/icon/bufficon ui/idcard/bg/background',
  );
}
