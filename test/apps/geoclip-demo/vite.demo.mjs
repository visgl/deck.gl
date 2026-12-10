import base from '../../../examples/vite.config.local.mjs';
const cfg = typeof base === 'function' ? await base({command: 'serve', mode: 'development'}) : base;
// The shared config aliases '@loaders.gl/core' to a folder, which breaks its subpath exports.
const alias = (cfg.resolve?.alias || []).filter(a => a.find !== '@loaders.gl/core');
export default {...cfg, resolve: {...cfg.resolve, alias}, optimizeDeps: {...(cfg.optimizeDeps || {}), include: [...(cfg.optimizeDeps?.include || []), 'cdt2d']}};
