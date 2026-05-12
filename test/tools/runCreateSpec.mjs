import createSpec from './createSpec.mjs';

['scss', 'sass'].forEach((ext) => {
    createSpec(ext);
});
