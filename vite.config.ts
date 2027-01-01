import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';

/** Emits sw.js with the list of every built file, so the installed app works offline from the first visit. */
function serviceWorker(): Plugin {
  return {
    name: 'doodle-walk-service-worker',
    apply: 'build',
    generateBundle(_, bundle) {
      const built = Object.keys(bundle).filter(f => !f.endsWith('.map'));
      const copied = readdirSync('public', { recursive: true, withFileTypes: true })
        .filter(e => e.isFile())
        .map(e => `${e.parentPath}/${e.name}`.replace(/^public\//, ''));
      const files = ['./', ...built, ...copied];
      const version = createHash('sha256').update(files.join('\n')).digest('hex').slice(0, 10);
      const source = readFileSync('src/pwa/sw.js', 'utf8')
        .replace('self.__PRECACHE__', JSON.stringify(files))
        .replace('self.__VERSION__', JSON.stringify(version));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}

export default defineConfig({
  // relative paths, so the build works from any folder on any host
  base: './',
  plugins: [serviceWorker()],
  build: { target: 'es2022' },
});
