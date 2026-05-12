import assert from 'node:assert/strict';

function customImporter(path, prev) {
    assert.equal(path, 'import-with-custom-logic');
    assert.match(prev, /(sass|scss)[/\\]custom-importer\.(scss|sass)/);
    assert.ok(this && Object.prototype.hasOwnProperty.call(this, 'options'));

    return customImporter.returnValue;
}

customImporter.returnValue = {
    contents: '.custom-imported {}'
};

export default customImporter;
