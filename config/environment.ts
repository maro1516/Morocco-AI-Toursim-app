// Which environment this build runs in (ADR-013, docs/ENVIRONMENTS.md).
// Set at build time by VITE_APP_ENV in .env.development / .env.preprod / .env.production.
// development = your machine (npm run dev), preprod = pp.moroccoaitour.com, production = moroccoaitour.com.

export type AppEnv = 'development' | 'preprod' | 'production';
export const APP_ENVS: AppEnv[] = ['development', 'preprod', 'production'];

export function resolveEnv(raw: string | undefined, dev: boolean): AppEnv {
  if (raw === 'development' || raw === 'preprod' || raw === 'production') return raw;
  return dev ? 'development' : 'production';
}

export const APP_ENV: AppEnv = resolveEnv(import.meta.env.VITE_APP_ENV as string | undefined, import.meta.env.DEV);
export const IS_PRODUCTION = APP_ENV === 'production';

/** Label and colour of the banner shown on every non-production build. */
export const ENV_LABEL: Record<AppEnv, string> = {
  development: 'Development',
  preprod: 'Pre-production',
  production: 'Production',
};
