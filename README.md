# Rudyo Video Studio

Application Next.js pour générer un storyboard, préparer des prompts vidéo et orchestrer un montage.

## Mode sans IA

Le flux principal peut tourner sans service IA externe.

- Le storyboard retombe automatiquement sur une version locale si Ollama n'est pas disponible.
- L'analyse musique locale découpe le morceau en sections avec un BPM estimé.
- La préparation des clips produit quand même les plans, prompts et exports texte/JSON.
- Les aperçus image passent par un fallback SVG local si le fournisseur distant échoue.
- Le montage final repose sur vos fichiers mp4 dans media/plans et sur FFmpeg.

Flux recommandé sans IA :

1. Lancez le storyboard.
2. Analysez votre morceau audio.
3. Préparez les clips.
4. Créez ou tournez vos rushs en dehors de l'application.
5. Uploadez les mp4 dans media/plans.
6. Lancez le montage final.

## Lancer en local

```bash
npm install
npm run setup:local
npm run dev:local
```

Puis ouvrir `http://localhost:3000`.

Vérification rapide :

```bash
npm run check:local
curl http://localhost:3000/api/health
```

Le mode local active aussi `USE_MOCK_STORYBOARD=true` pour tester le flux sans clé OpenAI. La génération MP4 utilise FFmpeg et écrit les vidéos dans `media/export`.

Pour utiliser les crédits de l'API OpenAI en local :

```bash
npm run setup:openai
npm run dev:local
```

Cette commande réutilise `OPENAI_API_KEY` depuis l'environnement local sans afficher la clé, force `AI_PROVIDER=openai` et désactive le storyboard mock.

## Stockage cloud (production)

Le projet supporte maintenant 2 modes de stockage automatiquement :

- **Local** (par défaut): écrit dans `media/*`.
- **Cloud** (si `BLOB_READ_WRITE_TOKEN` est défini): écrit dans Vercel Blob.

Variables d'environnement importantes :

- `BLOB_READ_WRITE_TOKEN`: active le stockage cloud.
- `CLOUD_STORAGE_PREFIX` (optionnel): préfixe des objets Blob (par défaut `rudyo-video-studio`).
- `REPLICATE_API_TOKEN` (optionnel): génération vidéo automatisée.
- `REPLICATE_VIDEO_MODEL` (optionnel): modèle Replicate, ex. `bytedance/seedance-1-pro`.
- `OLLAMA_BASE_URL` et `OLLAMA_MODEL` (optionnel): amélioration locale via Ollama. L'application reste utilisable sans eux.
- `DEFAULT_AI_PROVIDER` (optionnel): `ollama`, `openai` ou `blackbox`.
- `OPENAI_API_KEY` et `OPENAI_MODEL` (optionnel): génération storyboard / prompts via OpenAI.
- `OPENAI_DIAGNOSTIC_ADMIN_TOKEN` (serveur uniquement): jeton aléatoire d’au moins 32 caractères pour protéger le test administrateur OpenAI.
- `OPENAI_BASE_URL` (optionnel): base personnalisée pour OpenAI-compatible.
- `BLACKBOX_API_KEY` et `BLACKBOX_MODEL` (optionnel): génération storyboard / prompts via Blackbox AI.
- `BLACKBOX_BASE_URL` (optionnel): base personnalisée pour Blackbox AI (par défaut `https://api.blackbox.ai`).

### Diagnostic OpenAI du tutorat

Configurez `OPENAI_API_KEY`, `OPENAI_MODEL` et `OPENAI_DIAGNOSTIC_ADMIN_TOKEN` dans Vercel Production. Le jeton administrateur peut être généré avec `openssl rand -hex 32`; ne le préfixez jamais par `NEXT_PUBLIC_` et ne le transmettez pas au portail apprenant.

Après déploiement, ouvrez `/admin/openai-test` et saisissez ce jeton pour envoyer « Réponds uniquement par OK. ». Le diagnostic appelle le même endpoint Chat Completions que `/api/tutor`, sans jeton Supabase, accès à une leçon ni réservation de quota. Il retourne seulement le résultat, le modèle et l’usage en tokens, ou un code d’erreur expurgé. Il ne change pas `AI_PROVIDER`.

## Déploiement en ligne (Vercel)

1. Importer le repo sur Vercel.
2. Ajouter les variables d'environnement (`BLOB_READ_WRITE_TOKEN`, etc.).
3. Déployer.

Une fois déployé, les endpoints API (`upload`, `projects`, exports JSON/TXT, vidéo finale, miniature) utilisent le stockage cloud automatiquement.

## Note montage FFmpeg

Le montage s'appuie sur `ffmpeg` / `ffprobe` via les scripts `scripts/montage.js` et `scripts/montage-advanced.js`.

- En local/VPS: installez FFmpeg sur la machine.
- En serverless strict: prévoyez un worker dédié (container/VM) si FFmpeg n'est pas disponible.

L'analyse audio locale utilise aussi `ffprobe` (inclus avec FFmpeg).
# rudyo-video-studio-ia
# rudyo-video-studio-
# rudyo-video-studio-ia

### Génération vidéo Sand AI

Dans Vercel, configurez `SAND_API_KEY` avec une clé de l’organisation Sand AI et
`SAND_VIDEO_ADMIN_TOKEN` avec un jeton distinct généré par `openssl rand -hex 32`.
Ces valeurs sont réservées au serveur. `SAND_VIDEO_MODEL` permet de choisir un
modèle activé pour l’organisation, avec `magi-2` par défaut.

La page `/admin/sand-video` permet de créer un plan de 4 à 30 secondes, de vérifier
son statut par identifiant et d’ouvrir le lien vidéo fourni par Sand AI. Pour modifier
une vidéo existante, indiquez un lien HTTPS de téléchargement direct (signé si
nécessaire) ou l’identifiant d’un fichier vidéo déjà téléversé dans votre organisation
Sand AI. Pour conserver la bande-son originale, réassociez-la à la vidéo au montage.
