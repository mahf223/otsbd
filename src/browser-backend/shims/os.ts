export function tmpdir(): string {
  return '/tmp';
}

export function platform(): string {
  return 'browser';
}

export function homedir(): string {
  return '/';
}

const osShim = { tmpdir, platform, homedir };
export default osShim;
