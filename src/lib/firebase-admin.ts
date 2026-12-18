import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const candidatePaths = [
  path.resolve(process.cwd(), 'firebase-applet-config.json'),
  path.resolve(__dirname, '../../firebase-applet-config.json'),
];

let projectId: string | undefined = process.env.FIREBASE_PROJECT_ID;
for (const configPath of candidatePaths) {
  if (fs.existsSync(configPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
      if (parsed?.projectId) {
        projectId = parsed.projectId;
        break;
      }
    } catch {
      // Ignore malformed optional config
    }
  }
}

if (!getApps().length) {
  initializeApp(projectId ? { projectId } : undefined);
}

export const adminAuth = getAuth();
