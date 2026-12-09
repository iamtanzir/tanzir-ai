import { nodeResolve } from '@rollup/plugin-node-resolve';
import commonjs from '@rollup/plugin-commonjs';
import copy from 'rollup-plugin-copy';
import { terser } from 'rollup-plugin-terser';

const appConfig = {
  input: 'app.js',
  output: {
    file: 'dist/app.bundle.js',
    format: 'iife',
    name: 'MrRobotApp',
    sourcemap: false,
  },
  plugins: [
    nodeResolve(),
    commonjs(),
    copy({
      targets: [
        { src: 'index.html', dest: 'dist', transform: (content) => content.toString().replaceAll('src="dist/app.bundle.js', 'src="app.bundle.js') },
        { src: 'styles.css', dest: 'dist' },
        { src: 'db.js', dest: 'dist' },
        { src: 'theme-boot.js', dest: 'dist' },
        { src: 'version.json', dest: 'dist' },
        { src: 'manifest.json', dest: 'dist' },
        { src: 'models-free.json', dest: 'dist' },
        { src: 'skills.json', dest: 'dist' },
        { src: 'skills-catalog.json', dest: 'dist' },
        {
          src: 'sw.js',
          dest: 'dist',
          transform: (content) => content.toString()
            .replaceAll('"./dist/app.bundle.js', '"./app.bundle.js')
            .replaceAll('"./dist/webllm.js', '"./webllm.js'),
        },
        { src: 'icon-192.png', dest: 'dist' },
        { src: 'icon-512.png', dest: 'dist' },
        { src: 'fonts/*', dest: 'dist/fonts' },
      ],
      hook: 'writeBundle',
    }),
  ],
};

// Separate on-demand bundle for the offline model runtime (~kept out of the
// main app bundle). Loaded from our own origin so it works offline.
const webllmConfig = {
  input: 'offline-webllm.js',
  output: {
    file: 'dist/webllm.js',
    format: 'esm',
    sourcemap: false,
  },
  plugins: [nodeResolve(), commonjs(), terser()],
};

export default [appConfig, webllmConfig];
