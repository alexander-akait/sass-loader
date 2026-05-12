/**
 * This file can be used to track changes in the spec introduced by newer node-sass versions.
 * This can be useful to check if the tests need to be adjusted to new behavior.
 *
 * If you want to check if there are any changes:
 *
 * 1. First, install the old version of node-sass
 * 2. Run `npm run create-spec`
 * 3. Now install the new version of node-sass
 * 4. Remove `{ skip: true }` from the describe-block in this file to activate the test
 * 5. Run `npm run test-spec`
 */

import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import createSpec from './tools/createSpec.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const testFolder = __dirname;
const matchCss = /\.css$/;

function readSpec(folder) {
    const result = {};

    fs.readdirSync(folder).forEach((file) => {
        if (matchCss.test(file)) {
            result[file] = fs.readFileSync(path.join(folder, file), 'utf8');
        }
    });

    return result;
}

function writeSpec(folder, spec) {
    Object.keys(spec).forEach((specName) => {
        fs.writeFileSync(path.resolve(folder, specName), spec[specName], 'utf8');
    });
}

for (const ext of ['scss', 'sass']) {
    describe(ext + ' spec', { skip: true }, () => {
        const specFolder = path.resolve(testFolder, ext, 'spec');

        const oldSpec = readSpec(specFolder);
        createSpec(ext);
        const newSpec = readSpec(specFolder);

        after(() => {
            // Write old spec back to the folder so that future tests will also fail
            writeSpec(specFolder, oldSpec);
        });

        Object.keys(oldSpec).forEach((specName) => {
            it(specName + ' should not have been changed', () => {
                assert.equal(oldSpec[specName], newSpec[specName]);
            });
        });
    });
}
