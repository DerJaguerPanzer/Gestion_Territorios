// ============================================================
// CONFIGURACION DE SUPABASE
// Reemplaza estos dos valores con los tuyos:
// Project Settings -> API -> Project URL / anon public key
// ============================================================
const SUPABASE_URL = 'https://fwyoismlebhmufuusfis.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZ3eW9pc21sZWJobXVmdXVzZmlzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODYxMjU2MzMsImV4cCI6MjEwMTcwMTYzM30.c8z9T-uuqXSpNExpVpQwLrO9OMVbMUpXgu4cwo7s-IU';

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
