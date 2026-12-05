import { defineConfig } from 'vitest/config';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default defineConfig({
  test: {
    environment: 'jsdom',
    globals: true,
    exclude: ['**/node_modules/**', '**/tests/**', '**/dist/**'],
    // React only exports `act` from its development build. Without this, a test that renders a
    // component gets "React.act is not a function" depending on how NODE_ENV was inherited.
    env: { NODE_ENV: 'development' },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
});