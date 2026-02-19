/**
 * Build script for serverless deployment
 *
 * This script prepares the codebase for deployment to:
 * - Google Cloud Functions
 * - Cloudflare Workers
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function copyDirectoryContents(sourceDir, targetDir) {
  const entries = fs.readdirSync(sourceDir, { withFileTypes: true });
  for (const entry of entries) {
    const sourcePath = path.join(sourceDir, entry.name);
    const targetPath = path.join(targetDir, entry.name);

    if (entry.isDirectory()) {
      fs.mkdirSync(targetPath, { recursive: true });
      copyDirectoryContents(sourcePath, targetPath);
      continue;
    }

    if (entry.isFile()) {
      fs.copyFileSync(sourcePath, targetPath);
    }
  }
}

console.log('🔨 Building for serverless deployment...');

// Ensure dist directory exists
const distDir = path.join(__dirname, 'dist');
if (!fs.existsSync(distDir)) {
  fs.mkdirSync(distDir, { recursive: true });
}

// Copy package.json to dist (for GCF deployment)
const packageJsonPath = path.join(__dirname, 'package.json');
const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf-8'));
const serverlessPackageJson = {
  ...packageJson,
  scripts: {
    start: 'node index.js',
  },
  // Remove dev dependencies for smaller deployment
  devDependencies: {},
  // Remove "type": "module" since we're using CommonJS for deployment
  type: undefined,
};

fs.writeFileSync(
  path.join(distDir, 'package.json'),
  JSON.stringify(serverlessPackageJson, null, 2)
);

console.log('✅ Copied package.json to dist/');

// Node.js 22 GCF buildpack defaults to function.js if source is not explicitly set.
// Emit a thin wrapper so deployments consistently find the function source file.
fs.writeFileSync(
  path.join(distDir, 'function.js'),
  'module.exports = require("./index.js");\n'
);

console.log('✅ Created function.js wrapper in dist/');

// Copy package-lock.json if it exists (for deterministic builds)
const packageLockPath = path.join(__dirname, 'package-lock.json');
if (fs.existsSync(packageLockPath)) {
  fs.copyFileSync(packageLockPath, path.join(distDir, 'package-lock.json'));
  console.log('✅ Copied package-lock.json to dist/');
}

// Copy migrations directory (if needed for database setup)
const migrationsDir = path.join(__dirname, 'migrations');
const distMigrationsDir = path.join(distDir, 'migrations');

if (fs.existsSync(migrationsDir)) {
  if (!fs.existsSync(distMigrationsDir)) {
    fs.mkdirSync(distMigrationsDir, { recursive: true });
  }

  copyDirectoryContents(migrationsDir, distMigrationsDir);

  console.log('✅ Copied migrations to dist/migrations/');
}

console.log('✅ Build complete!');
console.log('\nNext steps:');
console.log('  - For GCF: npm run deploy:gcf');
console.log('  - For Workers: npm run deploy:workers');
