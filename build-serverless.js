/**
 * Build script for serverless deployment
 * 
 * This script prepares the codebase for deployment to:
 * - Google Cloud Functions
 * - Cloudflare Workers
 */

const fs = require('fs');
const path = require('path');

console.log('🔨 Building for serverless deployment...');

// Ensure dist directory exists
const distDir = path.join(__dirname, 'dist');
if (!fs.existsSync(distDir)) {
  fs.mkdirSync(distDir, { recursive: true });
}

// Copy package.json to dist (for GCF deployment)
const packageJson = require('./package.json');
const serverlessPackageJson = {
  ...packageJson,
  scripts: {
    start: 'node index.js',
  },
  // Remove dev dependencies for smaller deployment
  devDependencies: {},
};

fs.writeFileSync(
  path.join(distDir, 'package.json'),
  JSON.stringify(serverlessPackageJson, null, 2)
);

console.log('✅ Copied package.json to dist/');

// Copy migrations directory (if needed for database setup)
const migrationsDir = path.join(__dirname, 'migrations');
const distMigrationsDir = path.join(distDir, 'migrations');

if (fs.existsSync(migrationsDir)) {
  if (!fs.existsSync(distMigrationsDir)) {
    fs.mkdirSync(distMigrationsDir, { recursive: true });
  }
  
  const migrationFiles = fs.readdirSync(migrationsDir);
  migrationFiles.forEach(file => {
    fs.copyFileSync(
      path.join(migrationsDir, file),
      path.join(distMigrationsDir, file)
    );
  });
  
  console.log('✅ Copied migrations to dist/migrations/');
}

console.log('✅ Build complete!');
console.log('\nNext steps:');
console.log('  - For GCF: npm run deploy:gcf');
console.log('  - For Workers: npm run deploy:workers');

