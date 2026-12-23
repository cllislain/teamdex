import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

/** How looking for new game pictures ended. */
export type Got =
  | { readonly state: 'new' | 'same' }
  | {
      readonly state: 'failed';
      /** no-git: it is not on this PC. no-copy: the folder was not made with git, or comes from somewhere else. */
      readonly why: 'no-git' | 'no-copy' | 'git';
      /** What git said, for the owner to read. */
      readonly said?: string;
    };

/** Where pictures may come from. Only tests use anything else. */
export interface Source {
  readonly address: RegExp;
  readonly protocol: string;
}
const GITHUB: Source = { address: /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/, protocol: 'https' };

/** A slow line may need long, but not for ever. */
const LONGEST = 30 * 60_000;

/**
 * Brings the picture folder up to date with where it was cloned from. Nothing from the page gets into the command, there is no
 * shell, and git is told to run no hooks or helpers, to follow no links and to use one protocol. It only ever adds to
 * what is there: with changes of its own in the folder, git refuses and leaves it as it was.
 */
export async function getPictures(folder: string, { address, protocol }: Source = GITHUB): Promise<Got> {
  // Without this, git would look for a repository further up, and find teamdex's own neighbours.
  const home = join(folder, '.git');
  if (!existsSync(home)) return { state: 'failed', why: 'no-copy' };
  const git = (...args: readonly string[]): Promise<string> =>
    new Promise((resolve, reject) => {
      const safe = [
        '-C',
        folder,
        `--git-dir=${home}`,
        `--work-tree=${folder}`,
        ...[
          `core.hooksPath=${join(home, 'no-hooks')}`,
          'core.fsmonitor=false',
          'core.symlinks=false',
          'credential.helper=',
          'protocol.allow=never',
          `protocol.${protocol}.allow=always`,
        ].flatMap((c) => ['-c', c]),
      ];
      const env = { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never', LC_ALL: 'C' };
      // Not `cwd`: Windows looks for a program there first, and this folder is a stranger's.
      const options = { env, timeout: LONGEST, maxBuffer: 16 * 1024 * 1024, windowsHide: true };
      execFile('git', [...safe, ...args], options, (error, out, said) => {
        if (error) reject(Object.assign(new Error(error.message), { code: error.code, said }));
        else resolve(out.trim());
      });
    });
  try {
    if (!address.test(await git('remote', 'get-url', 'origin'))) return { state: 'failed', why: 'no-copy' };
    const before = await git('rev-parse', 'HEAD');
    await git('pull', '--ff-only', '--no-rebase', '--no-tags', '--no-recurse-submodules', '--quiet');
    return { state: before === (await git('rev-parse', 'HEAD')) ? 'same' : 'new' };
  } catch (error) {
    const { code, said = '' } = error as { code?: unknown; said?: string };
    if (code === 'ENOENT') return { state: 'failed', why: 'no-git' };
    const line = said
      .split('\n')
      .map((l) => l.trim())
      .find((l) => /^(?:fatal|error):/.test(l));
    return { state: 'failed', why: 'git', ...(line !== undefined && { said: line.slice(0, 300) }) };
  }
}
