#!/usr/bin/env node
// Vercel build entry (vercel.json buildCommand, MSJ-451).
// VERCEL_ENV=production (branch master) -> production build against the prod Supabase project.
// Any other deployment (preprod branch, PR previews)  -> preprod build, robots.txt blocks crawlers.
import { execSync } from 'node:child_process';
import fs from 'node:fs';

const env = process.env.VERCEL_ENV || 'preview';
const prod = env === 'production';
const ref = process.env.VERCEL_GIT_COMMIT_SHA ? process.env.VERCEL_GIT_COMMIT_SHA.slice(0, 7) : 'local';
console.log(`vercel-build: VERCEL_ENV=${env} branch=${process.env.VERCEL_GIT_COMMIT_REF || '?'} sha=${ref}`);

execSync(prod ? 'npm run build' : 'npm run build:preprod', { stdio: 'inherit' });
if (!prod) fs.writeFileSync('dist/robots.txt', 'User-agent: *\nDisallow: /\n');
