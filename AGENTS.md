# Sổ Tay — Supabase project
This repository is migrating from Base44 to Supabase at the user's explicit request.
Active frontend: React + Vite + Supabase JS. Provider-independent UI uses src/api/backend.js.
Supabase schema/RLS/storage: supabase/migrations/. Never put service_role/secret keys in VITE_ variables.
Run npm run check and npm run build before finishing changes.
Use npm run dev for the real backend; npm run dev:preview is isolated sample data.
Read README.md and SUPABASE-SETUP.md for setup. legacy-base44/ and base44/ retain historical source only; never deploy them.
Do not claim cloud integration is tested without a configured project and real accounts.

