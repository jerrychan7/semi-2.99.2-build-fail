import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SemiRspackPlugin } from '@douyinfe/semi-rspack-plugin';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('@rspack/cli').Configuration} */
export default {
  entry: './src/index.tsx',
  output: {
    path: path.resolve(__dirname, 'dist'),
    filename: 'main.js',
    clean: true,
  },
  module: {
    rules: [
      {
        test: /\.tsx?$/,
        use: {
          loader: 'builtin:swc-loader',
          options: {
            jsc: {
              parser: { syntax: 'typescript', tsx: true },
              transform: { react: { runtime: 'automatic' } },
            },
          },
        },
      },
      {
        test: /\.scss$/,
        type: 'css/auto',
        use: ['sass-loader'],
      },
      {
        test: /\.css$/,
        type: 'css/auto',
      },
    ],
  },
  resolve: {
    extensions: ['.tsx', '.ts', '.js'],
  },
  plugins: [
    new SemiRspackPlugin({
      theme: '@semi-bot/semi-theme-2.99.2-build-fail',
    }),
  ],
};
