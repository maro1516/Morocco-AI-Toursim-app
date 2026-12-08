#!/usr/bin/env node
// Vercel build entry (vercel.json buildCommand, MSJ-451).
// Branch master -> production build against the prod Supabase project.
// Any other branch (preprod, PR previews) -> preprod build, robots.txt blocks crawlers.
// Keyed on the branch, not VERCEL_ENV, so a wrong "production branch" setting on Vercel can never ship
// preprod code built against the prod database.
import { execSync } from 'node:child_process';
import fs from 'node:fs';

const env = process.env.VERCEL_ENV || 'preview';
const branch = process.env.VERCEL_GIT_COMMIT_REF || '';
const prod = branch === 'master';
const ref = process.env.VERCEL_GIT_COMMIT_SHA ? process.env.VERCEL_GIT_COMMIT_SHA.slice(0, 7) : 'local';
console.log(`vercel-build: VERCEL_ENV=${env} branch=${branch || '?'} build=${prod ? 'production' : 'preprod'} sha=${ref}`);

execSync(prod ? 'npm run build' : 'npm run build:preprod', { stdio: 'inherit' });
if (!prod) fs.writeFileSync('dist/robots.txt', 'User-agent: *\nDisallow: /\n');
