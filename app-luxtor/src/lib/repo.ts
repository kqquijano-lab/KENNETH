import { crearRepoDemo } from './repoDemo';
import { crearRepoSupabase } from './repoSupabase';
import type { Repo } from './tipos';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const llave = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

export const ES_DEMO = !url || !llave;
export const repo: Repo = ES_DEMO ? crearRepoDemo() : crearRepoSupabase(url!, llave!);
