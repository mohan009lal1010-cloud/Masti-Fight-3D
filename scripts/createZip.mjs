import fs from 'fs';
import path from 'path';
import JSZip from 'jszip';

const ROOT = process.cwd();
const DIST_DIR = path.join(ROOT, 'dist');
const ANDROID_ASSETS_PUBLIC = path.join(ROOT, 'android', 'app', 'src', 'main', 'assets', 'public');
const PUBLIC_DIR = path.join(ROOT, 'public');
const OUTPUT_ZIP_ROOT = path.join(ROOT, 'MASTI_FIGHT_3D_NEW.zip');
const OUTPUT_ZIP_PUBLIC = path.join(PUBLIC_DIR, 'MASTI_FIGHT_3D_NEW.zip');

const EXCLUDED_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  '.aistudio',
]);

const EXCLUDED_FILES = new Set([
  'MASTI_FIGHT_3D_NEW.zip',
  'bun.lock',
]);

function copyDirSync(src, dest) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirSync(srcPath, destPath);
    } else if (!EXCLUDED_FILES.has(entry.name)) {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function addDirectoryToZip(zip, dirPath, basePath = '') {
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (EXCLUDED_DIRS.has(entry.name)) continue;
      addDirectoryToZip(zip, path.join(dirPath, entry.name), path.posix.join(basePath, entry.name));
    } else {
      if (EXCLUDED_FILES.has(entry.name)) continue;
      const fullPath = path.join(dirPath, entry.name);
      const relZipPath = basePath ? path.posix.join(basePath, entry.name) : entry.name;
      zip.file(relZipPath, fs.readFileSync(fullPath));
    }
  }
}

async function main() {
  if (fs.existsSync(DIST_DIR)) {
    fs.rmSync(ANDROID_ASSETS_PUBLIC, { recursive: true, force: true });
    copyDirSync(DIST_DIR, ANDROID_ASSETS_PUBLIC);
    console.log('Synced dist/ into android/app/src/main/assets/public/');
  }

  const zip = new JSZip();
  addDirectoryToZip(zip, ROOT);

  const buffer = await zip.generateAsync({
    type: 'nodebuffer',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });

  fs.mkdirSync(PUBLIC_DIR, { recursive: true });
  fs.writeFileSync(OUTPUT_ZIP_ROOT, buffer);
  fs.writeFileSync(OUTPUT_ZIP_PUBLIC, buffer);
  console.log(`Created ${OUTPUT_ZIP_ROOT} (${(buffer.length / 1024).toFixed(1)} KB)`);
  console.log(`Created ${OUTPUT_ZIP_PUBLIC} (${(buffer.length / 1024).toFixed(1)} KB)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
