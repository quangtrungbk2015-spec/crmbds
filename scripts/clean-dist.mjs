import { existsSync, lstatSync, realpathSync, rmSync } from 'node:fs';
import path from 'node:path';
const root = realpathSync(process.cwd());
const target = path.join(root, 'dist');
if (existsSync(target)) {
  if (lstatSync(target).isSymbolicLink() || realpathSync(target) !== target || path.dirname(target) !== root) throw new Error('Không xóa thư mục build có đường dẫn bất thường.');
  rmSync(target, { recursive: true, force: true });
}
