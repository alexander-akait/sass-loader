import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import webpack from 'webpack';
import enhancedReqFactory from 'enhanced-require';
import customImporter from './tools/customImporter.mjs';
import customFunctions from './tools/customFunctions.mjs';

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const CR = /\r/g;
const syntaxStyles = ['scss', 'sass'];
const pathToSassLoader = path.resolve(__dirname, '../index.js');
const pathToErrorFileNotFound = path.resolve(__dirname, './scss/error-file-not-found.scss');
const pathToErrorFileNotFound2 = path.resolve(__dirname, './scss/error-file-not-found-2.scss');
const pathToErrorFile = path.resolve(__dirname, './scss/error.scss');
const pathToErrorImport = path.resolve(__dirname, './scss/error-import.scss');

// `enhanced-require` walks the parent's `module` to resolve modules. This is an
// ESM file, so synthesize a CJS-like module object rooted at this directory.
const fakeModule = {
    filename: __filename,
    paths: require.resolve.paths('.') || [path.resolve(__dirname, '..', 'node_modules')],
    require
};

function readCss(ext, id) {
    return fs.readFileSync(path.join(__dirname, ext, 'spec', id + '.css'), 'utf8').replace(CR, '');
}

function pathToSassFile(ext, id) {
    return 'raw!' + pathToSassLoader + '!' + path.join(__dirname, ext, id + '.' + ext);
}

function testSync(name, id, config) {
    syntaxStyles.forEach((ext) => {
        it(name + ' (' + ext + ')', () => {
            const expectedCss = readCss(ext, id);
            const sassFile = pathToSassFile(ext, id);
            const webpackConfig = Object.assign(config ? config(ext) : {}, {
                entry: sassFile
            });

            const enhancedReq = enhancedReqFactory(fakeModule, webpackConfig);
            const actualCss = enhancedReq(webpackConfig.entry);

            fs.writeFileSync(path.join(__dirname, 'output', name + '.' + ext + '.sync.css'), actualCss, 'utf8');
            assert.equal(actualCss, expectedCss);
        });
    });
}

function testAsync(name, id, config) {
    syntaxStyles.forEach((ext) => {
        it(name + ' (' + ext + ')', () => new Promise((resolve, reject) => {
            const expectedCss = readCss(ext, id);
            const sassFile = pathToSassFile(ext, id);
            const webpackConfig = Object.assign(config ? config(ext) : {}, {
                entry: sassFile,
                output: {
                    path: path.join(__dirname, 'output'),
                    filename: 'bundle.' + ext + '.js',
                    libraryTarget: 'commonjs2'
                }
            });

            webpack(webpackConfig, (err, stats) => {
                if (err) {
                    return reject(err);
                }
                if (stats.hasErrors()) {
                    return reject(stats.compilation.errors[0]);
                }
                if (stats.hasWarnings()) {
                    return reject(stats.compilation.warnings[0]);
                }
                const bundlePath = path.resolve(__dirname, './output/bundle.' + ext + '.js');
                delete require.cache[bundlePath];

                const actualCss = require(bundlePath);
                fs.writeFileSync(path.join(__dirname, 'output', name + '.' + ext + '.async.css'), actualCss, 'utf8');
                try {
                    assert.equal(actualCss, expectedCss);
                    resolve();
                } catch (e) {
                    reject(e);
                }
            });
        }));
    });
}

describe('sass-loader', () => {

    describe('basic', () => {
        testSync('should compile simple sass without errors (sync)', 'language');
        testAsync('should compile simple sass without errors (async)', 'language');
    });

    describe('config', () => {
        it('should override sassLoader config with loader query', () => {
            const expectedCss = readCss('sass', 'language');
            const webpackConfig = Object.assign({}, {
                entry: 'raw!' + pathToSassLoader + '?indentedSyntax!' + path.join(__dirname, 'sass', 'language.sass'),
                sassLoader: {
                    // Incorrect setting here should be overridden by loader query
                    indentedSyntax: false
                }
            });

            const enhancedReq = enhancedReqFactory(fakeModule, webpackConfig);
            const actualCss = enhancedReq(webpackConfig.entry);

            fs.writeFileSync(path.join(__dirname, 'output', 'should override sassLoader config with loader query.sass.sync.css'), actualCss, 'utf8');
            assert.equal(actualCss, expectedCss);
        });
    });

    describe('imports', () => {
        testSync('should resolve imports correctly (sync)', 'imports');
        testAsync('should resolve imports correctly (async)', 'imports');

        // Test for issue: https://github.com/jtangelder/sass-loader/issues/32
        testSync('should pass with multiple imports (sync)', 'multiple-imports');
        testAsync('should pass with multiple imports (async)', 'multiple-imports');

        // Test for issue: https://github.com/jtangelder/sass-loader/issues/73
        testSync('should resolve imports from other language style correctly (sync)', 'import-other-style');
        testAsync('should resolve imports from other language style correctly (async)', 'import-other-style');

        testSync('should resolve imports from another directory declared by includePaths correctly (sync)', 'import-include-paths', (ext) => ({
            sassLoader: {
                includePaths: [path.join(__dirname, ext, 'from-include-path')]
            }
        }));
        testAsync('should resolve imports from another directory declared by includePaths correctly (async)', 'import-include-paths', (ext) => ({
            sassLoader: {
                includePaths: [path.join(__dirname, ext, 'from-include-path')]
            }
        }));

        testSync('should not resolve CSS imports (sync)', 'import-css');
        testAsync('should not resolve CSS imports (async)', 'import-css');

        testSync('should compile bootstrap-sass without errors (sync)', 'bootstrap-sass');
        testAsync('should compile bootstrap-sass without errors (async)', 'bootstrap-sass');
    });

    describe('custom importers', () => {
        testSync('should use custom importer', 'custom-importer', () => ({
            sassLoader: {
                importer: customImporter
            }
        }));
        testAsync('should use custom importer', 'custom-importer', () => ({
            sassLoader: {
                importer: customImporter
            }
        }));
    });

    describe('custom functions', () => {
        testSync('should expose custom functions', 'custom-functions', () => ({
            sassLoader: {
                functions: customFunctions
            }
        }));
        testAsync('should expose custom functions', 'custom-functions', () => ({
            sassLoader: {
                functions: customFunctions
            }
        }));
    });

    describe('prepending data', () => {
        testSync('should extend the data-option if present', 'prepending-data', () => ({
            sassLoader: {
                data: '$prepended-data: hotpink;'
            }
        }));
        testAsync('should extend the data-option if present', 'prepending-data', () => ({
            sassLoader: {
                data: '$prepended-data: hotpink;'
            }
        }));
    });

    describe('errors', () => {
        it('should output understandable errors in entry files', (t) => {
            let captured;
            try {
                enhancedReqFactory(fakeModule)(pathToSassLoader + '!' + pathToErrorFile);
            } catch (err) {
                captured = err;
            }
            assert.ok(captured, 'expected an error to be thrown');
            assert.match(captured.message, /\.syntax-error''/);
            assert.match(captured.message, /Invalid CSS after/);
            assert.match(captured.message, /\(line 1, column 14\)/);
            assert.notEqual(captured.message.indexOf(pathToErrorFile), -1);
            // Snapshot the normalized error message so unexpected changes surface.
            t.assert.snapshot(normalizeErrorMessage(captured.message));
        });

        it('should output understandable errors of imported files', (t) => {
            let captured;
            try {
                enhancedReqFactory(fakeModule)(pathToSassLoader + '!' + pathToErrorImport);
            } catch (err) {
                captured = err;
            }
            assert.ok(captured, 'expected an error to be thrown');
            assert.match(captured.message, /\.syntax-error''/);
            assert.match(captured.message, /Invalid CSS after "\.syntax-error''": expected "\{", was ""/);
            assert.match(captured.message, /\(line 1, column 14\)/);
            assert.notEqual(captured.message.indexOf(pathToErrorFile), -1);
            t.assert.snapshot(normalizeErrorMessage(captured.message));
        });

        it('should output understandable errors when a file could not be found', (t) => {
            let captured;
            try {
                enhancedReqFactory(fakeModule)(pathToSassLoader + '!' + pathToErrorFileNotFound);
            } catch (err) {
                captured = err;
            }
            assert.ok(captured, 'expected an error to be thrown');
            assert.match(captured.message, /@import "does-not-exist";/);
            assert.match(captured.message, /File to import not found or unreadable: does-not-exist/);
            assert.match(captured.message, /\(line 1, column 1\)/);
            assert.notEqual(captured.message.indexOf(pathToErrorFileNotFound), -1);
            t.assert.snapshot(normalizeErrorMessage(captured.message));
        });

        it('should not auto-resolve imports with explicit file names', (t) => {
            let captured;
            try {
                enhancedReqFactory(fakeModule)(pathToSassLoader + '!' + pathToErrorFileNotFound2);
            } catch (err) {
                captured = err;
            }
            assert.ok(captured, 'expected an error to be thrown');
            assert.match(captured.message, /@import "\.\/another\/_module\.scss";/);
            assert.match(captured.message, /File to import not found or unreadable: \.\/another\/_module\.scss/);
            assert.match(captured.message, /\(line 1, column 1\)/);
            assert.notEqual(captured.message.indexOf(pathToErrorFileNotFound2), -1);
            t.assert.snapshot(normalizeErrorMessage(captured.message));
        });
    });
});

// Strip absolute paths so snapshots are reproducible across machines.
function normalizeErrorMessage(message) {
    return message.split(__dirname).join('<test>');
}
