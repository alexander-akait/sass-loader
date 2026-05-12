import sass from 'node-sass';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import customImporter from './customImporter.mjs';
import customFunctions from './customFunctions.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const testFolder = path.resolve(__dirname, '../');
const error = 'error';

export default function createSpec(ext) {
    const basePath = path.join(testFolder, ext);
    const testNodeModules = path.relative(basePath, path.join(testFolder, 'node_modules')) + path.sep;
    const pathToBootstrap = path.relative(basePath, path.resolve(testFolder, '..', 'node_modules', 'bootstrap-sass'));

    fs.readdirSync(path.join(testFolder, ext))
        .filter((file) => path.extname(file) === '.' + ext && file.slice(0, error.length) !== error)
        .map((file) => {
            const fileName = path.join(basePath, file);
            const fileWithoutExt = file.slice(0, -ext.length - 1);
            const sassOptions = {
                importer(url) {
                    if (url === 'import-with-custom-logic') {
                        return customImporter.returnValue;
                    }
                    if (/\.css$/.test(url) === false) { // Do not transform css imports
                        url = url
                            .replace(/^~bootstrap-sass/, pathToBootstrap)
                            .replace(/^~/, testNodeModules);
                    }
                    return {
                        file: url
                    };
                },
                functions: customFunctions,
                includePaths: [
                    path.join(testFolder, ext, 'another'),
                    path.join(testFolder, ext, 'from-include-path')
                ]
            };

            if (/prepending-data/.test(fileName)) {
                sassOptions.data = '$prepended-data: hotpink;' + os.EOL + fs.readFileSync(fileName, 'utf8');
                sassOptions.indentedSyntax = /\.sass$/.test(fileName);
            } else {
                sassOptions.file = fileName;
            }

            const css = sass.renderSync(sassOptions).css;
            fs.writeFileSync(path.join(basePath, 'spec', fileWithoutExt + '.css'), css, 'utf8');
        });
}
