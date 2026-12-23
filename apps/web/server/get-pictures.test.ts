import { execFileSync } from 'node:child_process';
import { chmod, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getPictures } from './get-pictures.ts';

let dir: string;
let theirs: string;
let ours: string;
const git = (cwd: string, ...args: string[]) =>
  execFileSync('git', ['-c', 'user.name=x', '-c', 'user.email=x@example.com', ...args], { cwd, stdio: 'pipe' });
const HERE = { address: /^file:/, protocol: 'file' };

async function publish(name: string) {
  await writeFile(join(theirs, name), name);
  git(theirs, 'add', '.');
  git(theirs, 'commit', '-qm', name);
}

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'teamdex-git-'));
  [theirs, ours] = [join(dir, 'theirs'), join(dir, 'ours')];
  await mkdir(theirs);
  git(theirs, 'init', '-q');
  await publish('one.png');
  git(dir, 'clone', '-q', '--depth', '1', pathToFileURL(theirs).href, ours);
});
afterEach(async () => {
  await rm(dir, { recursive: true, force: true, maxRetries: 5 });
});

describe('getting new pictures', () => {
  it('says when there is nothing new, and brings what is', async () => {
    expect(await getPictures(ours, HERE)).toEqual({ state: 'same' });
    await publish('two.png');
    expect(await getPictures(ours, HERE)).toEqual({ state: 'new' });
    expect(await readdir(ours)).toContain('two.png');
  });

  it('runs no hooks', async () => {
    const mark = join(dir, 'ran');
    const hook = join(ours, '.git', 'hooks', 'post-merge');
    await writeFile(hook, `#!/bin/sh\necho ran > "${mark.replaceAll('\\', '/')}"\n`);
    await chmod(hook, 0o755);
    await publish('two.png');
    expect(await getPictures(ours, HERE)).toEqual({ state: 'new' });
    await expect(readFile(mark)).rejects.toThrow();
  });

  it('takes nothing from anywhere but GitHub', async () => {
    expect(await getPictures(ours)).toEqual({ state: 'failed', why: 'no-copy' });
    git(ours, 'remote', 'set-url', 'origin', 'https://github.com.example.com/a/b.git');
    expect(await getPictures(ours)).toEqual({ state: 'failed', why: 'no-copy' });
  });

  it('leaves a folder with changes of its own as it is', async () => {
    await writeFile(join(ours, 'one.png'), 'mine');
    await writeFile(join(theirs, 'one.png'), 'theirs');
    git(theirs, 'commit', '-qam', 'change');
    expect(await getPictures(ours, HERE)).toMatchObject({ state: 'failed', why: 'git' });
    expect(await readFile(join(ours, 'one.png'), 'utf8')).toBe('mine');
  });

  it('never takes a repository from further up', async () => {
    const inside = join(ours, 'inside');
    await mkdir(inside);
    expect(await getPictures(inside, HERE)).toEqual({ state: 'failed', why: 'no-copy' });
  });
});
